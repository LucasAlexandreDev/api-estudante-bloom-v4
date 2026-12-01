/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e atualização de status das notificações do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const notificacaoDAO                                               = require('../../model/DAO/notificacao/notificacaoDAO')
const { enviarResposta, enviarErroInterno }                        = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos, converterBooleans }    = require('../../utils/controllerHelpers')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas e converter o indicador booleano de leitura da notificação
const formatarNotificacao = (item) => converterBooleans(
    removerCampos(item, ['id_aluno', 'id_comunicado']),
    ['lida']
)

// ---| Funções de Consulta e Atualização de Notificações |---

// Função responsável por listar as notificações do estudante com filtro opcional para não lidas
const listar = async (request, response) => {
    try {
        const itens = (
            await notificacaoDAO.listar(
                request.idAluno,
                request.query.nao_lidas === 'true'
            )
        ).map(formatarNotificacao)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                notificacoes : itens,
                total        : itens.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_notificacoes') // 500
    }
}

// Função responsável por marcar uma notificação específica do estudante como lida
const marcarLida = async (request, response) => {
    try {
        const id        = Number(request.params.id)
        const existente = await notificacaoDAO.buscarPorId(request.idAluno, id)

        if (!existente) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        const retorno = await notificacaoDAO.marcarLida(request.idAluno, id)
        if (!retorno) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        const notificacao = await notificacaoDAO.buscarPorId(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                notificacao: notificacao
                    ? formatarNotificacao(notificacao)
                    : { id_notificacao: id, lida: true }
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'marcar_notificacao_lida') // 500
    }
}

// Função responsável por marcar todas as notificações pendentes do estudante como lidas
const marcarTodasLidas = async (request, response) => {
    try {
        const retorno    = await notificacaoDAO.marcarTodasLidas(request.idAluno)
        const quantidade = Number(retorno?.notificacoes_atualizadas || 0)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                notificacoes_atualizadas: quantidade
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'marcar_todas_notificacoes_lidas') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar,
    marcarLida,
    marcarTodasLidas
}