/*****************************************************************************
 * Objective  : Arquivo responsável por consumir os recursos institucionais e arquivos privados pela API de Instituição do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Funções Auxiliares de Configuração e Validação |---

// Função responsável por montar a URL completa de destino na API de Instituição com parâmetros de consulta
const montarUrl = (caminho, query = {}) => {
    const base    = process.env.INSTITUICAO_API_BASE_URL
    const prefixo = process.env.INSTITUICAO_API_ESTUDANTE_PREFIX || '/v1/bloom/instituicao/integracao/estudante'

    if (!base) {
        const error = new Error('INSTITUICAO_API_BASE_URL nao configurada')
        error.code  = 'CONFIGURACAO_AUSENTE'
        throw error
    }

    const url = new URL(
        `${prefixo.replace(/\/$/, '')}/${String(caminho).replace(/^\//, '')}`,
        base
    )

    Object.entries(query || {}).forEach(([chave, valor]) => {
        if (valor === undefined || valor === null || valor === '') return

        if (Array.isArray(valor)) {
            valor.forEach((item) => url.searchParams.append(chave, String(item)))
        } else {
            url.searchParams.set(chave, String(valor))
        }
    })

    return url
}

// Função responsável por definir o tempo limite seguro para a comunicação com a API de Instituição
const obterTimeout = (timeoutInformado) => {
    const valor = Number(timeoutInformado || process.env.INSTITUICAO_API_TIMEOUT_MS || 10000)

    return Number.isFinite(valor) && valor >= 1000 ? valor : 10000
}

// Função responsável por obter e validar a chave de integração interna entre os serviços
const obterChaveServico = () => {
    const chave = String(process.env.INSTITUICAO_API_SERVICE_KEY || '').trim()

    if (chave.length < 32 || chave.startsWith('COLOCAR_')) {
        const error = new Error('INSTITUICAO_API_SERVICE_KEY ausente, invalida ou de exemplo')
        error.code  = 'CONFIGURACAO_AUSENTE'
        throw error
    }

    return chave
}

// Função responsável por validar o ID do estudante autenticado antes de encaminhar chamadas internas
const validarIdAluno = (valor) => {
    const idAluno = Number(valor)

    if (!Number.isSafeInteger(idAluno) || idAluno <= 0) {
        const error = new Error('O ID do estudante autenticado nao foi informado ou e invalido.')
        error.code  = 'DADOS_INVALIDOS'
        throw error
    }

    return idAluno
}

// ---| Funções de Requisição na API de Instituição |---

// Função responsável por encaminhar requisições JSON ou multipart com identidade do aluno para a API de Instituição
const requisitar = async (caminho, opcoes = {}) => {
    const metodo  = String(opcoes.metodo || 'GET').toUpperCase()
    const url     = montarUrl(caminho, opcoes.query)
    const idAluno = validarIdAluno(opcoes.idAluno)

    const headers = {
        Accept                    : 'application/json',
        'X-Bloom-Integration-Key' : obterChaveServico(),
        'X-Estudante-Id'          : String(idAluno)
    }

    if (opcoes.idempotencyKey) headers['Idempotency-Key'] = String(opcoes.idempotencyKey)

    let body

    // Monta FormData quando houver envio de arquivos anexos ou serializa JSON para payloads padrão
    if (opcoes.arquivos && opcoes.arquivos.length) {
        const formulario = new FormData()
        formulario.append('dados', JSON.stringify(opcoes.dados || {}))

        opcoes.arquivos.forEach((arquivo) => {
            formulario.append(
                'arquivos',
                new Blob([arquivo.buffer], { type: arquivo.mimetype }),
                arquivo.originalname
            )
        })

        body = formulario
    } else if (!['GET','HEAD'].includes(metodo) && opcoes.dados !== undefined) {
        headers['Content-Type'] = 'application/json'
        body                    = JSON.stringify(opcoes.dados)
    }

    let resposta

    try {
        resposta = await fetch(url, {
            method  : metodo,
            headers : headers,
            body    : body,
            signal  : AbortSignal.timeout(obterTimeout(opcoes.timeoutMs))
        })
    } catch (error) {
        const falha = new Error('Nao foi possivel comunicar com a API de Instituicao Bloom.')
        falha.code  = error.name === 'TimeoutError' || error.name === 'AbortError'
            ? 'TIMEOUT_INSTITUICAO'
            : 'SERVICO_INSTITUICAO_INDISPONIVEL'
        falha.cause = error
        throw falha
    }

    const texto = await resposta.text()
    let retorno

    try {
        retorno = texto.trim() ? JSON.parse(texto) : {}
    } catch (error) {
        const falha  = new Error('A API de Instituicao retornou uma resposta que nao e JSON.')
        falha.code   = 'RESPOSTA_INVALIDA_INSTITUICAO'
        falha.status = resposta.status
        throw falha
    }

    if (!retorno || typeof retorno !== 'object' || Array.isArray(retorno)) {
        const falha  = new Error('A API de Instituicao retornou um formato inesperado.')
        falha.code   = 'RESPOSTA_INVALIDA_INSTITUICAO'
        falha.status = resposta.status
        throw falha
    }

    return {
        status : resposta.status,
        body   : retorno
    }
}

// Função responsável por recuperar arquivos privados pelo gateway institucional sem expor a chave ao aplicativo
const requisitarArquivo = async (caminho, opcoes = {}) => {
    const url     = montarUrl(caminho, opcoes.query)
    const idAluno = validarIdAluno(opcoes.idAluno)

    const headers = {
        Accept                    : '*/*',
        'X-Bloom-Integration-Key' : obterChaveServico(),
        'X-Estudante-Id'          : String(idAluno)
    }

    let resposta

    try {
        resposta = await fetch(url, {
            method  : 'GET',
            headers : headers,
            signal  : AbortSignal.timeout(obterTimeout(opcoes.timeoutMs))
        })
    } catch (error) {
        const falha = new Error('Nao foi possivel comunicar com a API de Instituicao para recuperar o arquivo.')
        falha.code  = error.name === 'TimeoutError' || error.name === 'AbortError'
            ? 'TIMEOUT_INSTITUICAO'
            : 'SERVICO_INSTITUICAO_INDISPONIVEL'
        falha.cause = error
        throw falha
    }

    if (!resposta.ok) {
        const texto = await resposta.text()
        let corpo   = {}

        try {
            corpo = texto.trim() ? JSON.parse(texto) : {}
        } catch (error) {
            corpo = {
                status      : false,
                status_code : resposta.status,
                message     : 'A API de Instituicao retornou uma resposta invalida para o arquivo.',
                response    : {}
            }
        }

        return {
            status : resposta.status,
            body   : corpo
        }
    }

    const buffer = Buffer.from(await resposta.arrayBuffer())

    return {
        status        : resposta.status,
        arquivo       : buffer,
        contentType   : resposta.headers.get('content-type') || 'application/octet-stream',
        contentLength : String(buffer.length)
    }
}

// ---| Export das Funções |---
module.exports = {
    requisitar,
    requisitarArquivo,
    validarIdAluno
}