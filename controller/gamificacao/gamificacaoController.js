/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta de resumo, conquistas e histórico de XP da gamificação do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const gamificacaoDAO                         = require('../../model/DAO/gamificacao/gamificacaoDAO')
const gamificacaoService                     = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno }  = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos } = require('../../utils/controllerHelpers')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas do resumo de gamificação antes do retorno
const formatarResumo = (resumo) => removerCampos(
    resumo,
    ['id_aluno', 'id_gamificacao']
)

// Função responsável por remover chaves internas de uma conquista antes do retorno
const formatarConquista = (conquista) => removerCampos(
    conquista,
    ['id_tipo_conquista', 'id_aluno_conquista', 'id_aluno']
)

// Função responsável por remover chaves internas de um registro de histórico de XP antes do retorno
const formatarHistorico = (registro) => removerCampos(
    registro,
    ['id_aluno', 'chave_idempotencia']
)

// ---| Funções de Consulta de Gamificação |---

// Função responsável por obter o resumo de nível, pontuação e progresso de XP do estudante
const obterResumo = async (request, response) => {
    try {
        const gamificacao = formatarResumo(await gamificacaoService.obterResumo(request.idAluno))

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, { gamificacao })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'obter_resumo_gamificacao') // 500
    }
}

// Função responsável por listar as conquistas vinculadas ao estudante autenticado
const listarConquistas = async (request, response) => {
    try {
        const conquistas = (await gamificacaoDAO.buscarConquistas(request.idAluno)).map(formatarConquista)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                conquistas : conquistas,
                total      : conquistas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_conquistas') // 500
    }
}

// Função responsável por listar o histórico de ganhos de XP do estudante autenticado
const listarHistoricoXP = async (request, response) => {
    try {
        const historico = (await gamificacaoDAO.listarHistoricoXP(request.idAluno)).map(formatarHistorico)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                historico_xp : historico,
                total        : historico.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_historico_xp') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obterResumo,
    listarConquistas,
    listarHistoricoXP
}