/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta, persistência e controle de ciclos das tarefas Pomodoro do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                  = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')

// ---| Funções de Consulta de Tarefas, Configurações e Status Pomodoro |---

// Função responsável por listar todas as tarefas Pomodoro vinculadas ao estudante
const listar = async (idAluno) => knex('vw_tarefas_pomodoro_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('id_tarefa', 'desc')

// Função responsável por buscar uma tarefa Pomodoro específica do estudante pelo ID
const buscarPorId = async (idAluno, id) => knex('vw_tarefas_pomodoro_estudante')
    .where({
        id_aluno  : idAluno,
        id_tarefa : id
    })
    .first()

// Função responsável por calcular o percentual concluído de uma tarefa Pomodoro via SQL Function
const buscarPercentual = async (idTarefa, idAluno) => {
    const resultado = await knex.raw(
        'SELECT fn_percentual_pomodoro(?, ?) AS percentual_concluido',
        [idTarefa, idAluno]
    )

    return Number(resultado?.[0]?.[0]?.percentual_concluido || 0)
}

// Função responsável por listar todas as configurações de tempo Pomodoro disponíveis
const listarConfiguracoes = async () => knex('vw_configuracoes_pomodoro')
    .orderBy('id_pomodoro', 'asc')

// Função responsável por buscar a configuração Pomodoro associada a uma tarefa do estudante
const buscarConfiguracao = async (idTarefa, idAluno) => knex('vw_pomodoro_tarefas_estudante')
    .where({
        id_tarefa : idTarefa,
        id_aluno  : idAluno
    })
    .first()

// Função responsável por localizar o ID do status da tarefa considerando variações com e sem acentuação
const buscarStatus = async (nomePreferido) => {
    const nomes = nomePreferido === 'concluida'
        ? ['Concluida', 'Concluída']
        : (nomePreferido === 'andamento'
            ? ['Em andamento']
            : ['Nao iniciada', 'Não iniciada', 'Nao iniciado', 'Não iniciado'])

    let registro = null

    for (const nome of nomes) {
        registro = await knex('tbl_status_tarefa')
            .select('id')
            .where({ nome })
            .first()

        if (registro) break
    }

    if (!registro) {
        throw new Error(`Status de tarefa nao cadastrado: ${nomePreferido}`)
    }

    return registro.id
}

// ---| Funções de Persistência Transacional e Registro de Ciclos |---

// Função responsável por criar uma nova tarefa e vincular sua configuração Pomodoro em transação única
const criar = async (dados) => knex.transaction(async (trx) => {
    const [id] = await trx('tbl_tarefa').insert(dados.tarefa)

    if (dados.id_pomodoro) {
        await trx('tbl_pomodoro_tarefa').insert({
            id_tarefa   : id,
            id_pomodoro : dados.id_pomodoro
        })
    }

    return id
})

// Função responsável por atualizar os dados de uma tarefa e substituir sua configuração Pomodoro em transação
const atualizar = async (idAluno, id, dados, idPomodoro) => knex.transaction(async (trx) => {
    if (Object.keys(dados).length) {
        await trx('tbl_tarefa')
            .where({
                id       : id,
                id_aluno : idAluno
            })
            .update(dados)
    }

    if (idPomodoro !== undefined) {
        await trx('tbl_pomodoro_tarefa')
            .where({ id_tarefa: id })
            .del()

        await trx('tbl_pomodoro_tarefa').insert({
            id_tarefa   : id,
            id_pomodoro : idPomodoro
        })
    }
})

// Função responsável por remover uma tarefa, seu histórico e vínculos Pomodoro em transação única
const remover = async (idAluno, id) => knex.transaction(async (trx) => {
    await trx('tbl_historico_pomodoro')
        .where({
            id_tarefa : id,
            id_aluno  : idAluno
        })
        .del()

    await trx('tbl_pomodoro_tarefa')
        .where({ id_tarefa: id })
        .del()

    return trx('tbl_tarefa')
        .where({
            id       : id,
            id_aluno : idAluno
        })
        .del()
})

// Função responsável por registrar a conclusão de um ciclo Pomodoro via stored procedure
const concluirCiclo = async (id, idAluno, chave) => executarProcedure(
    'sp_registrar_ciclo_pomodoro',
    [id, idAluno, chave]
)

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    buscarPercentual,
    listarConfiguracoes,
    buscarConfiguracao,
    buscarStatus,
    criar,
    atualizar,
    remover,
    concluirCiclo
}