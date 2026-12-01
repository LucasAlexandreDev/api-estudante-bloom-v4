/*****************************************************************************
 * Objective  : Validar o token temporario de autorizacao do modulo Diario
 * Version    : 4.1.0
*****************************************************************************/

const crypto = require('crypto')

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const criarErro = (codigo) => Object.assign(new Error(codigo), { code: codigo })

const decodificarJsonBase64Url = (valor) => {
    try {
        return JSON.parse(Buffer.from(valor, 'base64url').toString('utf8'))
    } catch (error) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }
}

// Valida assinatura, algoritmo, emissor, audiencia, finalidade, usuario e expiracao do JWT
const validarTokenDiario = (token, idUsuario, segredo, agora = Math.floor(Date.now() / 1000)) => {
    if (typeof token !== 'string' || !token.trim() || typeof segredo !== 'string' || segredo.length < 32) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    const partes = token.split('.')
    if (partes.length !== 3 || partes.some((parte) => !parte)) throw criarErro('DIARIO_TOKEN_INVALIDO')

    const cabecalho = decodificarJsonBase64Url(partes[0])
    const payload = decodificarJsonBase64Url(partes[1])

    if (!cabecalho || cabecalho.alg !== 'HS256' || (cabecalho.typ && cabecalho.typ !== 'JWT')) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    let assinaturaRecebida
    try {
        assinaturaRecebida = Buffer.from(partes[2], 'base64url')
    } catch (error) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    const assinaturaEsperada = crypto
        .createHmac('sha256', segredo)
        .update(`${partes[0]}.${partes[1]}`)
        .digest()

    if (assinaturaRecebida.length !== assinaturaEsperada.length
        || !crypto.timingSafeEqual(assinaturaRecebida, assinaturaEsperada)) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    const audienciaValida = payload.aud === 'bloom-api-estudante-diario'
        || (Array.isArray(payload.aud) && payload.aud.includes('bloom-api-estudante-diario'))

    if (
        payload.iss !== 'bloom-api-autenticacao'
        || !audienciaValida
        || payload.tipo_token !== 'diario_access'
        || payload.finalidade !== 'proteger_diario'
        || String(payload.sub || '') !== String(idUsuario)
        || !Number.isInteger(payload.exp)
        || payload.exp <= agora
        || (payload.nbf !== undefined && (!Number.isInteger(payload.nbf) || payload.nbf > agora))
        || typeof payload.jti !== 'string'
        || !payload.jti
        || !['biometria', 'senha'].includes(payload.metodo)
    ) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    if (payload.metodo === 'biometria') {
        if (typeof payload.id_dispositivo !== 'string' || !UUID.test(payload.id_dispositivo)) {
            throw criarErro('DIARIO_TOKEN_INVALIDO')
        }
    } else if (payload.id_dispositivo !== undefined) {
        throw criarErro('DIARIO_TOKEN_INVALIDO')
    }

    return payload
}

module.exports = validarTokenDiario
