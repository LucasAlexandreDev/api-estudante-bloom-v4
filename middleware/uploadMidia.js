/*****************************************************************************
 * Objective  : Arquivo responsável por receber e validar arquivos de mídia (imagem e áudio) via multipart/form-data
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const multer             = require('multer')
const path               = require('path')
const { enviarResposta } = require('../config/configMessages')

// ---| Constantes de Extensões e Tipos MIME Permitidos |---
const extensoesImagem = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif'])
const extensoesAudio  = new Set(['.mp3', '.m4a', '.wav', '.ogg'])
const tiposImagem     = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/octet-stream'
])
const tiposAudio      = new Set([
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'application/ogg',
    'application/mp4',
    'application/octet-stream'
])

// ---| Funções Auxiliares de Validação de Arquivo |---

// Função responsável por verificar se a extensão do arquivo corresponde ao tipo esperado
const extensaoPermitida = (arquivo, tipo) => {
    const extensao = path.extname(arquivo.originalname || '').toLowerCase()

    if (tipo === 'imagem') return extensoesImagem.has(extensao)
    if (tipo === 'audio')  return extensoesAudio.has(extensao)

    return extensoesImagem.has(extensao) || extensoesAudio.has(extensao)
}

// Função responsável por verificar se o tipo MIME informado é compatível com o tipo esperado
const tipoMimePermitido = (arquivo, tipo) => {
    const mime = String(arquivo.mimetype || '').toLowerCase()

    if (tipo === 'imagem') return tiposImagem.has(mime)
    if (tipo === 'audio')  return tiposAudio.has(mime)

    return tiposImagem.has(mime) || tiposAudio.has(mime)
}

// ---| Middleware Factory de Upload de Mídia |---

// Função fábrica responsável por configurar o Multer em memória e tratar erros de limite ou formato
const criarUploadMidia = (campos) => {
    const definicoes       = new Map(campos.map((campo) => [campo.name, campo]))
    const quantidadeMaxima = campos.reduce((total, campo) => total + campo.maxCount, 0)
    const limiteArquivo    = Number(process.env.UPLOAD_MAX_FILE_MB || 15) * 1024 * 1024

    const upload = multer({
        storage : multer.memoryStorage(),
        limits  : {
            fileSize  : limiteArquivo,
            files     : quantidadeMaxima,
            fields    : 30,
            fieldSize : 1024 * 1024,
            parts     : quantidadeMaxima + 30
        },
        fileFilter: (request, arquivo, callback) => {
            const definicao = definicoes.get(arquivo.fieldname)

            if (!definicao || !extensaoPermitida(arquivo, definicao.tipo) || !tipoMimePermitido(arquivo, definicao.tipo)) {
                const error = new Error('O campo ou formato do arquivo nao e permitido')
                error.code  = 'ARQUIVO_INVALIDO'

                return callback(error)
            }

            return callback(null, true)
        }
    })

    return (request, response, next) => upload.fields(
        campos.map(({ name, maxCount }) => ({ name, maxCount }))
    )(request, response, (error) => {
        if (!error) return next()

        if (error.code === 'LIMIT_FILE_SIZE') {
            return enviarResposta(
                response,
                'CORPO_MUITO_GRANDE',
                {},
                `Cada arquivo pode ter no maximo ${process.env.UPLOAD_MAX_FILE_MB || 15} MB.`
            ) // 413
        }

        if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_FIELD_COUNT') {
            return enviarResposta(
                response,
                'ARQUIVO_INVALIDO',
                {},
                'Quantidade ou campo de arquivo nao permitido para esta operacao.'
            ) // 400
        }

        if (error.code === 'ARQUIVO_INVALIDO' || error instanceof multer.MulterError) {
            return enviarResposta(
                response,
                'ARQUIVO_INVALIDO',
                {},
                error.message
            ) // 400
        }

        return next(error)
    })
}

// ---| Export das Funções |---
module.exports = {
    criarUploadMidia
}