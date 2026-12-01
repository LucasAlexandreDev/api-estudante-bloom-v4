/*****************************************************************************
 * Objective  : Proteger downloads de fotos e audios vinculados ao Diario
 * Version    : 4.1.0
*****************************************************************************/

const diarioDAO = require('../model/DAO/diario/diarioDAO')
const exigirDiarioDesbloqueado = require('./exigirDiarioDesbloqueado')
const { enviarResposta } = require('../config/configMessages')

const exigirDiarioEmArquivo = async (request, response, next) => {
    const plataformaAndroid = String(request.headers['x-platform'] || '').trim().toLowerCase() === 'android'
    if (!plataformaAndroid && request.sessaoBiometrica !== true) return next()

    const nomeArquivo = String(request.params.nomeArquivo || '')
    if (!nomeArquivo || nomeArquivo.startsWith('inst_')) return next()

    try {
        const pertenceAoDiario = await diarioDAO.arquivoPertenceAoDiario(request.idAluno, nomeArquivo)
        if (!pertenceAoDiario) return next()

        return exigirDiarioDesbloqueado(request, response, next)
    } catch (error) {
        if (error.code === 'ER_NO_SUCH_TABLE') return enviarResposta(response, 'DIARIO_BIOMETRIA_INDISPONIVEL')
        console.error('[Bloom][API-Estudante][arquivo_diario]', error.code || 'ERRO_NAO_CLASSIFICADO')
        return enviarResposta(response, 'ERRO_INTERNO')
    }
}

module.exports = exigirDiarioEmArquivo
