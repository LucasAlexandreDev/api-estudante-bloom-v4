/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e atualização de leitura das notificações do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                  = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')

// ---| Funções de Consulta de Notificações |---

// Função responsável por listar as notificações individuais do estudante com filtro opcional de não lidas
const listar = (idAluno, somenteNaoLidas = false) => {
    let consulta = knex('vw_notificacoes_estudante')
        .where({ id_aluno: idAluno })
        .whereNull('id_comunicado')
        .orderBy('data_hora', 'desc')

    if (somenteNaoLidas) {
        consulta = consulta.where('lida', 0)
    }

    return consulta
}

// Função responsável por contabilizar o total de notificações individuais ainda não lidas pelo estudante
const contarNaoLidas = async (idAluno) => {
    const resultado = await knex('vw_notificacoes_estudante')
        .where({
            id_aluno : idAluno,
            lida     : 0
        })
        .whereNull('id_comunicado')
        .count({ total: '*' })
        .first()

    return Number(resultado?.total || 0)
}

// Função responsável por buscar uma notificação individual específica pelo ID do estudante e da notificação
const buscarPorId = async (idAluno, id) => knex('vw_notificacoes_estudante')
    .where({
        id_aluno       : idAluno,
        id_notificacao : id
    })
    .whereNull('id_comunicado')
    .first()

// ---| Funções de Atualização de Leitura via Stored Procedures |---

// Função responsável por marcar uma notificação específica do estudante como lida via stored procedure
const marcarLida = async (idAluno, id) => executarProcedure(
    'sp_marcar_notificacao_lida',
    [id, idAluno]
)

// Função responsável por marcar todas as notificações do estudante como lidas via stored procedure
const marcarTodasLidas = async (idAluno) => executarProcedure(
    'sp_marcar_todas_notificacoes_lidas',
    [idAluno]
)

// ---| Export das Funções |---
module.exports = {
    listar,
    contarNaoLidas,
    buscarPorId,
    marcarLida,
    marcarTodasLidas
}