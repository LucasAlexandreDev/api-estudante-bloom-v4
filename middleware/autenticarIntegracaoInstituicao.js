/*****************************************************************************
 * Objective  : Arquivo responsável por autenticar requisições internas de integração institucional
 * Development: Lucas Alexandre da Silva
 * Version    : 3.1
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const crypto             = require('crypto')
const { enviarResposta } = require('../config/configMessages')

// ---| Middleware de Autenticação de Integração |---

// Função middleware responsável por validar o token de integração institucional no cabeçalho da requisição
const autenticarIntegracaoInstituicao = (request, response, next) => {
    const tokenConfigurado = String(process.env.INTEGRACAO_INSTITUICAO_TOKEN || '').trim()

    const esperado = Buffer.from(
        tokenConfigurado,
        'utf8'
    )

    const recebido = Buffer.from(
        String(request.headers['x-bloom-integration-key'] || '').trim(),
        'utf8'
    )

    // A ausência da chave no servidor é falha de configuração, não token inválido
    if (esperado.length < 32 || tokenConfigurado.startsWith('COLOCAR_')) {
        return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 500
    }

    if (!recebido.length) {
        return enviarResposta(response, 'CHAVE_INTEGRACAO_AUSENTE') // 401
    }

    // timingSafeEqual exige buffers do mesmo tamanho
    if (recebido.length !== esperado.length) {
        return enviarResposta(response, 'CHAVE_INTEGRACAO_INVALIDA') // 401 / 403
    }

    if (!crypto.timingSafeEqual(esperado, recebido)) {
        return enviarResposta(response, 'CHAVE_INTEGRACAO_INVALIDA') // 401 / 403
    }

    request.chamadaInstitucional = true
    return next()
}

// ---| Export das Funções |---
module.exports = autenticarIntegracaoInstituicao