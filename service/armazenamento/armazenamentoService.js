/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar o armazenamento privado de arquivos do estudante no Azure Blob Storage
 * Development: Lucas Alexandre da Silva
 * Version    : 2.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const crypto                = require('crypto')
const path                  = require('path')
const { BlobServiceClient } = require('@azure/storage-blob')

// ---| Variáveis de Controle de Conexão |---
let containerPromise = null

// ---| Funções de Configuração e Validação de Arquivos |---

// Função responsável por obter ou inicializar o cliente do container no Azure Blob Storage
const obterContainer = async () => {
    const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING

    if (!connectionString) {
        const error = new Error('Armazenamento Azure nao configurado')
        error.code  = 'CONFIGURACAO_AUSENTE'
        throw error
    }

    if (!containerPromise) {
        const client        = BlobServiceClient.fromConnectionString(connectionString)
        const nomeContainer = process.env.AZURE_STORAGE_CONTAINER || 'bloom-estudante'

        containerPromise = client
            .getContainerClient(nomeContainer)
            .createIfNotExists()
            .then(() => client.getContainerClient(nomeContainer))
            .catch((error) => {
                containerPromise = null
                throw error
            })
    }

    return containerPromise
}

// Função responsável por identificar e validar o tipo real do arquivo por meio dos magic bytes do buffer
const identificarTipoArquivo = (arquivo) => {
    const extensao = path.extname(arquivo.originalname || '').toLowerCase()
    const buffer   = arquivo.buffer

    if (!buffer || !Buffer.isBuffer(buffer) || buffer.length === 0) return null

    const assinaturas = {
        '.jpg'  : buffer.length >= 3  && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
        '.jpeg' : buffer.length >= 3  && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
        '.png'  : buffer.length >= 8  && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
        '.webp' : buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP',
        '.gif'  : buffer.length >= 6  && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6)),
        '.mp3'  : buffer.length >= 3  && (buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)),
        '.m4a'  : buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp',
        '.wav'  : buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE',
        '.ogg'  : buffer.length >= 4  && buffer.toString('ascii', 0, 4) === 'OggS'
    }

    if (!Object.prototype.hasOwnProperty.call(assinaturas, extensao) || !assinaturas[extensao]) return null

    const tipos = {
        '.jpg'  : 'image/jpeg',
        '.jpeg' : 'image/jpeg',
        '.png'  : 'image/png',
        '.webp' : 'image/webp',
        '.gif'  : 'image/gif',
        '.mp3'  : 'audio/mpeg',
        '.m4a'  : 'audio/mp4',
        '.wav'  : 'audio/wav',
        '.ogg'  : 'audio/ogg'
    }

    return tipos[extensao]
}

// Função responsável por validar o arquivo e lançar exceção caso o formato não seja permitido
const validarArquivo = (arquivo) => {
    const tipo = identificarTipoArquivo(arquivo)

    if (!tipo) {
        const error = new Error('O conteudo do arquivo nao corresponde a um formato permitido')
        error.code  = 'ARQUIVO_INVALIDO'
        throw error
    }

    return tipo
}

// ---| Funções de Envio (Upload) de Arquivos |---

// Função responsável por validar e enviar um único arquivo do estudante para o Azure Blob Storage
const enviarArquivo = async (idAluno, arquivo) => {
    const tipo   = validarArquivo(arquivo)
    const limite = Number(process.env.UPLOAD_MAX_FILE_MB || 15) * 1024 * 1024

    if (arquivo.size > limite) {
        const error = new Error('O arquivo excede o tamanho permitido')
        error.code  = 'LIMITE_ARQUIVO'
        throw error
    }

    const container = await obterContainer()
    const extensao  = path.extname(arquivo.originalname || '').toLowerCase()
    const nome      = `${idAluno}_${crypto.randomUUID()}${extensao}`
    const blob      = container.getBlockBlobClient(nome)

    await blob.uploadData(arquivo.buffer, {
        blobHTTPHeaders: { blobContentType: tipo }
    })

    const base = String(process.env.PUBLIC_API_BASE_URL || `http://localhost:${process.env.PORT || 8081}`).replace(/\/$/, '')

    return {
        nome_arquivo : nome,
        url          : `${base}/v1/bloom/estudante/arquivos/${nome}`,
        tipo         : tipo,
        tamanho      : arquivo.size
    }
}

// Função responsável por enviar múltiplos arquivos e reverter os uploads concluídos em caso de falha parcial
const enviarArquivos = async (idAluno, arquivos = []) => {
    const enviados = []

    try {
        for (const item of arquivos) {
            const resultado = await enviarArquivo(idAluno, item.arquivo)
            enviados.push({
                campo: item.campo,
                ...resultado
            })
        }

        return enviados
    } catch (error) {
        await removerUploads(idAluno, enviados)
        throw error
    }
}

// ---| Funções de Consulta e Remoção de Arquivos |---

// Função responsável por remover um arquivo específico pertencente ao estudante no container
const removerArquivo = async (idAluno, nomeArquivo) => {
    const nome = String(nomeArquivo || '')

    if (!nome.startsWith(`${idAluno}_`) || nome.includes('..') || nome.includes('/') || nome.includes('\\')) {
        return false
    }

    const container = await obterContainer()
    const blob      = container.getBlockBlobClient(nome)
    const resultado = await blob.deleteIfExists()

    return Boolean(resultado.succeeded)
}

// Função responsável por remover em lote uma lista de arquivos recém-enviados
const removerUploads = async (idAluno, arquivos = []) => {
    const resultados = await Promise.allSettled(
        arquivos.map((arquivo) => removerArquivo(idAluno, arquivo.nome_arquivo))
    )

    for (const resultado of resultados) {
        if (resultado.status === 'rejected') {
            console.error('[Bloom][Armazenamento][limpar_upload]', resultado.reason?.code || resultado.reason?.message)
        }
    }

    return resultados
}

// Função responsável por extrair e validar o nome do arquivo a partir de sua URL pública na API
const obterNomeArquivoDaUrl = (idAluno, urlArquivo) => {
    if (typeof urlArquivo !== 'string' || !urlArquivo) return null

    try {
        const url             = new URL(urlArquivo)
        const baseConfigurada = String(process.env.PUBLIC_API_BASE_URL || `http://localhost:${process.env.PORT || 8081}`).replace(/\/$/, '')

        if (url.origin !== new URL(baseConfigurada).origin) return null

        const marcador = '/v1/bloom/estudante/arquivos/'
        const indice   = url.pathname.lastIndexOf(marcador)

        if (indice < 0 || indice + marcador.length >= url.pathname.length) return null

        const nome = decodeURIComponent(url.pathname.slice(indice + marcador.length))

        if (!nome || nome !== path.basename(nome) || nome.includes('..') || !nome.startsWith(`${idAluno}_`)) {
            return null
        }

        return nome
    } catch (error) {
        return null
    }
}

// Função responsável por remover múltiplos arquivos do container a partir de suas URLs
const removerPorUrls = async (idAluno, urls = []) => {
    const nomes = [
        ...new Set(
            urls
                .map((url) => obterNomeArquivoDaUrl(idAluno, url))
                .filter(Boolean)
        )
    ]

    const resultados = await Promise.allSettled(
        nomes.map((nome) => removerArquivo(idAluno, nome))
    )

    for (const resultado of resultados) {
        if (resultado.status === 'rejected') {
            console.error('[Bloom][Armazenamento][remover_midia]', resultado.reason?.code || resultado.reason?.message)
        }
    }

    return resultados
}

// Função responsável por obter a referência do blob e suas propriedades no container pelo nome do arquivo
const obterArquivo = async (nome) => {
    const container    = await obterContainer()
    const blob         = container.getBlockBlobClient(nome)
    const propriedades = await blob.getProperties()

    return {
        blob,
        propriedades
    }
}

// ---| Export das Funções |---
module.exports = {
    enviarArquivo,
    enviarArquivos,
    removerArquivo,
    removerUploads,
    removerPorUrls,
    identificarTipoArquivo,
    validarArquivo,
    obterNomeArquivoDaUrl,
    obterArquivo
}