/*****************************************************************************
 * Objective  : Arquivo responsável pela comunicação HTTP e validação de sessão junto à API de Autenticação do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Funções Auxiliares de Configuração de URL e Timeout |---

// Função responsável por montar a URL completa de destino na API de Autenticação
const montarUrl = (caminho) => {
    const base    = process.env.AUTH_API_BASE_URL
    const prefixo = process.env.AUTH_API_PREFIX || '/v1/bloom/autenticacao'

    if (!base) {
        const error = new Error('AUTH_API_BASE_URL nao configurada')
        error.code  = 'CONFIGURACAO_AUSENTE'
        throw error
    }

    return new URL(
        `${prefixo.replace(/\/$/, '')}/${caminho.replace(/^\//, '')}`,
        base
    ).toString()
}

// Função responsável por definir um tempo limite seguro para a comunicação entre as APIs
const obterTimeout = () => {
    const configurado = Number(process.env.AUTH_API_TIMEOUT_MS || 30000)

    if (!Number.isFinite(configurado) || configurado < 1000) {
        return 30000
    }

    return configurado
}

// ---| Funções de Comunicação e Validação na API de Autenticação |---

// Função responsável por executar requisições HTTP na API de Autenticação com tratamento de timeout e formato JSON
const requisitarAutenticacao = async (
    caminho,
    metodo        = 'GET',
    dados         = undefined,
    authorization = undefined
) => {
    const url = montarUrl(caminho)

    const headers = {
        Accept: 'application/json'
    }

    if (dados !== undefined) {
        headers['Content-Type'] = 'application/json'
    }

    if (authorization) {
        headers.Authorization = authorization
    }

    let resposta

    try {
        resposta = await fetch(url, {
            method  : metodo,
            headers : headers,
            body    : dados === undefined ? undefined : JSON.stringify(dados),
            signal  : AbortSignal.timeout(obterTimeout())
        })
    } catch (error) {
        const timeout = error.name === 'TimeoutError' || error.name === 'AbortError'

        const falha = new Error(
            timeout
                ? 'A requisicao excedeu o tempo limite da API de Autenticacao.'
                : 'Nao foi possivel consultar a API de Autenticacao.'
        )

        falha.code = timeout
            ? 'TIMEOUT_AUTENTICACAO'
            : 'SERVICO_AUTENTICACAO_INDISPONIVEL'

        falha.cause = error
        throw falha
    }

    let texto

    try {
        texto = await resposta.text()
    } catch (error) {
        const falha  = new Error('Nao foi possivel ler a resposta da API de Autenticacao.')
        falha.code   = 'RESPOSTA_INVALIDA_AUTENTICACAO'
        falha.status = resposta.status
        falha.cause  = error
        throw falha
    }

    let corpo

    try {
        corpo = texto.trim() ? JSON.parse(texto) : {}
    } catch (error) {
        const statusRetorno = resposta.ok ? 502 : resposta.status

        return {
            status        : statusRetorno,
            statusOrigem  : resposta.status,
            formatoValido : false,
            body          : {
                status      : false,
                status_code : statusRetorno,
                message     : 'A API de Autenticacao retornou uma resposta fora do formato JSON.',
                response    : {}
            }
        }
    }

    // A API espera receber um objeto JSON como resposta
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
        const statusRetorno = resposta.ok ? 502 : resposta.status

        return {
            status        : statusRetorno,
            statusOrigem  : resposta.status,
            formatoValido : false,
            body          : {
                status      : false,
                status_code : statusRetorno,
                message     : 'A API de Autenticacao retornou um formato de resposta inesperado.',
                response    : {}
            }
        }
    }

    return {
        status        : resposta.status,
        statusOrigem  : resposta.status,
        formatoValido : true,
        body          : corpo
    }
}

// Função responsável por validar a sessão do estudante consultando o endpoint /me da API de Autenticação
const validarSessao = async (token) => {
    const resultado = await requisitarAutenticacao(
        '/me',
        'GET',
        undefined,
        `Bearer ${token}`
    )

    if (resultado.status === 401 || resultado.status === 403) {
        const error = new Error('Token invalido ou expirado')
        error.code  = 'TOKEN_INVALIDO'
        throw error
    }

    if (resultado.status < 200 || resultado.status >= 300) {
        const error = new Error('A API de Autenticacao nao confirmou a sessao')
        error.code  = 'SERVICO_AUTENTICACAO_INDISPONIVEL'
        throw error
    }

    const usuario = resultado.body &&
        resultado.body.response &&
        resultado.body.response.usuario

    if (
        !usuario ||
        !/^\d+$/.test(String(usuario.id_aluno || '')) ||
        !/^\d+$/.test(String(usuario.id_usuario || ''))
    ) {
        const error = new Error('A resposta /me nao contem id_aluno e id_usuario')
        error.code  = 'PERFIL_AUTENTICACAO_INDISPONIVEL'
        throw error
    }

    return {
        id          : Number(usuario.id_usuario),
        id_usuario  : Number(usuario.id_usuario),
        id_aluno    : Number(usuario.id_aluno),
        nome        : usuario.nome_usuario,
        email       : usuario.email,
        tipo_perfil : usuario.nome_perfil
    }
}

// ---| Export das Funções |---
module.exports = {
    requisitarAutenticacao,
    validarSessao
}