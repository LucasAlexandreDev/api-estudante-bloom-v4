/*****************************************************************************
 * Objective  : Arquivo responsável por autenticar o token Bearer e validar a sessão do usuário
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const autenticacaoService = require('../service/autenticacao/autenticacaoService')
const { enviarResposta }  = require('../config/configMessages')

// ---| Middleware de Autenticação de Usuário |---

// Função middleware responsável por extrair o token Bearer do cabeçalho e validar a sessão ativa
const autenticarUsuario = async (request, response, next) => {
    const cabecalho = request.headers.authorization

    // Verifica se o cabeçalho Authorization está presente e segue o formato Bearer <token>
    if (typeof cabecalho !== 'string' || !/^Bearer\s+\S+$/i.test(cabecalho)) {
        return enviarResposta(response, 'TOKEN_AUSENTE') // 401
    }

    const token = cabecalho.replace(/^Bearer\s+/i, '').trim()

    try {
        request.usuarioAutenticado = await autenticacaoService.validarSessao(token)
        request.tokenAcesso        = token

        // A API de Autenticacao V4 inclui sid somente nos JWTs de sessoes biometricas.
        // O token ja foi validado pelo endpoint /me antes de ler este claim.
        try {
            const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
            request.sessaoBiometrica = Boolean(
                payload && typeof payload.sid === 'string' && payload.sid
                && String(payload.sub) === String(request.usuarioAutenticado.id_usuario)
            )
        } catch (error) {
            request.sessaoBiometrica = false
        }

        return next()
    } catch (error) {
        if (error.code === 'TOKEN_INVALIDO') {
            return enviarResposta(response, 'TOKEN_INVALIDO') // 401
        }

        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 500
        }

        return enviarResposta(response, 'PERFIL_AUTENTICACAO_INDISPONIVEL') // 503
    }
}

// ---| Export das Funções |---
module.exports = autenticarUsuario