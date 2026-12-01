/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta de resumo, conquistas, regras e histórico de XP da gamificação do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Resumo e Conquistas |---

// Função responsável por buscar o resumo de gamificação do estudante e calcular XP e percentual para o próximo nível via SQL Functions
const buscarResumo = async (idAluno) => {
    const resumo = await knex('vw_gamificacao_estudante')
        .where({ id_aluno: idAluno })
        .first()

    if (!resumo) return null

    const calculo = await knex.raw(
        'SELECT fn_xp_para_proximo_nivel(?) AS xp_para_proximo_nivel, fn_percentual_proximo_nivel(?) AS percentual_proximo_nivel',
        [resumo.xp_total, resumo.xp_total]
    )

    return {
        ...resumo,
        ...(calculo?.[0]?.[0] || {})
    }
}

// Função responsável por listar todas as conquistas do catálogo combinadas com o progresso individual do estudante
const buscarConquistas = async (idAluno) => {
    const catalogo = await knex('vw_catalogo_conquistas_estudante')
        .select('*')
        .orderBy('id_conquista', 'asc')

    const progresso = await knex('vw_progresso_conquistas_estudante')
        .select('id_conquista', 'marco_de_progresso', 'data_conclusao')
        .where({ id_aluno: idAluno })

    const porConquista = new Map(
        progresso.map((item) => [Number(item.id_conquista), item])
    )

    return catalogo.map((conquista) => {
        const registro = porConquista.get(Number(conquista.id_conquista))

        return {
            ...conquista,
            marco_de_progresso : registro ? registro.marco_de_progresso : 0,
            data_conclusao     : registro ? registro.data_conclusao : null,
            desbloqueada       : Boolean(registro && registro.data_conclusao)
        }
    })
}

// Função responsável por buscar os detalhes de uma conquista específica do catálogo pelo ID
const buscarConquista = async (idConquista) => knex('vw_catalogo_conquistas_estudante')
    .where({ id_conquista: idConquista })
    .first()

// Função responsável por buscar o registro de progresso de um estudante em uma conquista específica
const buscarProgresso = async (idAluno, idConquista) => knex('tbl_aluno_conquista')
    .where({
        id_aluno     : idAluno,
        id_conquista : idConquista
    })
    .first()

// ---| Funções de Regras, Histórico de Ações e XP |---

// Função responsável por listar as regras ativas de conquista associadas a um código de ação
const listarRegras = async (codigoAcao) => knex('tbl_regra_conquista')
    .select('*')
    .where({
        codigo_acao : codigoAcao,
        ativa       : 1
    })

// Função responsável por listar as datas/horas em que o estudante executou uma determinada ação
const listarDatasAcoes = async (idAluno, codigoAcao) => knex('tbl_historico_acao_aluno')
    .select('data_hora')
    .where({
        id_aluno    : idAluno,
        codigo_acao : codigoAcao
    })
    .orderBy('data_hora', 'desc')

// Função responsável por contabilizar o total de execuções de uma ação específica pelo estudante
const contarAcoes = async (idAluno, codigoAcao) => {
    const resultado = await knex('tbl_historico_acao_aluno')
        .count({ total: '*' })
        .where({
            id_aluno    : idAluno,
            codigo_acao : codigoAcao
        })
        .first()

    return Number(resultado?.total || 0)
}

// Função responsável por listar o histórico de ganhos de XP do estudante ordenado do mais recente para o mais antigo
const listarHistoricoXP = async (idAluno) => knex('vw_historico_xp_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('data_hora', 'desc')

// ---| Export das Funções |---
module.exports = {
    buscarResumo,
    buscarConquistas,
    listarRegras,
    buscarProgresso,
    buscarConquista,
    listarDatasAcoes,
    contarAcoes,
    listarHistoricoXP
}