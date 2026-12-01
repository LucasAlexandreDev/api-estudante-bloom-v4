/*****************************************************************************
- Objective  : Arquivo responsável pela consulta e persistência de compromissos e suas etapas no banco de dados
- Development: Lucas Alexandre da Silva
- Version    : 1.0
 *****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                  = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')

// ---| Funções de Consulta e Persistência de Compromissos |---

// Função responsável por listar os compromissos de um estudante com filtro opcional de período
const listar = async (idAluno, inicio, fim) => {
    let consulta = knex('vw_compromissos_estudante')
        .where({ id_aluno: idAluno })
        .orderBy('data_e_hora', 'asc')

    if (inicio) {
        consulta = consulta.where('data_e_hora', '>=', inicio)
    }

    if (fim) {
        consulta = consulta.where('data_e_hora', '<=', fim)
    }

    return consulta
}

// Função responsável por buscar um compromisso específico do estudante
const buscarPorId = async (idAluno, id) => {
    return knex('vw_compromissos_estudante')
        .where({
            id_aluno       : idAluno,
            id_compromisso : id
        })
        .first()
}

// Função responsável por inserir um novo compromisso na tabela e retornar o ID gerado
const criar = async (dados) => {
    const [id] = await knex('tbl_compromisso').insert(dados)
    return id
}

// Função responsável por atualizar os dados de um compromisso pertencente ao estudante
const atualizar = async (idAluno, id, dados) => {
    return knex('tbl_compromisso')
        .where({
            id       : id,
            id_aluno : idAluno
        })
        .update(dados)
}

// Função responsável por remover um compromisso e suas etapas vinculadas em uma única transação
const remover = async (idAluno, id) => {
    return knex.transaction(async (trx) => {
        // Confirma a propriedade antes de remover qualquer registro
        const compromisso = await trx('tbl_compromisso')
            .select('id')
            .where({
                id       : id,
                id_aluno : idAluno
            })
            .first()

        if (!compromisso) return 0

        // Remove as etapas vinculadas ao compromisso
        await trx('tbl_etapa_tarefa')
            .where({ id_compromisso: id })
            .del()

        // Remove o compromisso
        return trx('tbl_compromisso')
            .where({
                id       : id,
                id_aluno : idAluno
            })
            .del()
    })
}

// Função responsável por concluir um compromisso e registrar experiência/humor por meio da stored procedure
const concluir = async (id, idAluno, experiencia, humorDepois) => {
    return executarProcedure(
        'sp_concluir_compromisso',
        [id, idAluno, experiencia, humorDepois]
    )
}

// ---| Funções de Manipulação de Etapas do Compromisso |---

// Função responsável por listar as etapas vinculadas a um compromisso do estudante
const listarEtapas = async (idAluno, idCompromisso) => {
    return knex('vw_etapas_compromisso_estudante')
        .where({
            id_aluno       : idAluno,
            id_compromisso : idCompromisso
        })
        .orderBy('id_etapa', 'asc')
}

// Função responsável por criar uma nova etapa pendente para um compromisso
const criarEtapa = async (idCompromisso) => {
    const [id] = await knex('tbl_etapa_tarefa').insert({
        id_compromisso : idCompromisso,
        concluida      : 0
    })

    return id
}

// Função responsável por atualizar o status de conclusão de uma etapa via stored procedure
const atualizarEtapa = async (idEtapa, idAluno, concluida) => {
    return executarProcedure(
        'sp_atualizar_etapa_compromisso',
        [idEtapa, idAluno, concluida]
    )
}

// Função responsável por remover uma etapa específica de um compromisso
const removerEtapa = async (idEtapa, idCompromisso) => {
    return knex('tbl_etapa_tarefa')
        .where({
            id             : idEtapa,
            id_compromisso : idCompromisso
        })
        .del()
}

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    listarEtapas,
    criar,
    atualizar,
    remover,
    concluir,
    criarEtapa,
    atualizarEtapa,
    removerEtapa
}