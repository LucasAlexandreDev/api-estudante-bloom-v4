/*****************************************************************************
 * Objective  : Exigir autorizacao temporaria para o Diario no aplicativo Android
 * Version    : 4.1.0
*****************************************************************************/

const biometriaDAO = require('../model/DAO/biometria/biometriaDAO')
const validarTokenDiario = require('../utils/validarTokenDiario')
const { enviarResposta } = require('../config/configMessages')

const plataformaAndroid = (request) => String(request.headers['x-platform'] || '').trim().toLowerCase() === 'android'

const exigirDiarioDesbloqueado = async (request, response, next) => {
    // A biometria e exclusiva do aplicativo Android; os modulos Web preservam o acesso atual.
    if (!plataformaAndroid(request) && request.sessaoBiometrica !== true) return next()

    try {
        const idUsuario = Number(request.usuarioAutenticado && request.usuarioAutenticado.id_usuario)
        if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
            return enviarResposta(response, 'TOKEN_INVALIDO')
        }

        const protecaoAtiva = await biometriaDAO.existeProtecaoDiarioAtiva(idUsuario)
        if (!protecaoAtiva) return next()

        const segredo = String(process.env.JWT_DIARIO_SECRET || '')
        if (segredo.length < 32) return enviarResposta(response, 'DIARIO_BIOMETRIA_INDISPONIVEL')

        const token = request.headers['x-bloom-diario-token']
        if (typeof token !== 'string' || !token.trim()) {
            return enviarResposta(response, 'DIARIO_AUTORIZACAO_OBRIGATORIA')
        }

        const payload = validarTokenDiario(token, idUsuario, segredo)

        if (payload.metodo === 'biometria') {
            const dispositivoValido = await biometriaDAO.validarDispositivoDiario(
                idUsuario,
                payload.id_dispositivo
            )

            if (!dispositivoValido) return enviarResposta(response, 'DIARIO_TOKEN_INVALIDO')
        }

        request.diarioAutorizado = {
            metodo          : payload.metodo,
            idDispositivo   : payload.id_dispositivo || null,
            expiraEm        : payload.exp
        }

        return next()
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE') {
            console.error('[Bloom][API-Estudante][biometria_diario] Estrutura biometrica ausente no banco.')
            return enviarResposta(response, 'DIARIO_BIOMETRIA_INDISPONIVEL')
        }

        if (error.code === 'DIARIO_TOKEN_INVALIDO') {
            return enviarResposta(response, 'DIARIO_TOKEN_INVALIDO')
        }

        console.error('[Bloom][API-Estudante][biometria_diario]', error.code || 'ERRO_NAO_CLASSIFICADO')
        return enviarResposta(response, 'DIARIO_BIOMETRIA_INDISPONIVEL')
    }
}

module.exports = exigirDiarioDesbloqueado
