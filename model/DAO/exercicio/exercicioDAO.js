/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta de exercícios, etapas e registro de realizações do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Exercícios e Etapas |---

// Função responsável por listar todos os exercícios disponíveis para o estudante
const listar = async () => knex('vw_exercicios_estudante')
    .orderBy('id_exercicio', 'asc')

// Função responsável por buscar os detalhes de um exercício específico pelo ID
const buscarPorId = async (id) => knex('vw_exercicios_estudante')
    .where({ id_exercicio: id })
    .first()

// Função responsável por listar as etapas ordenadas de um exercício específico
const listarEtapas = async (id) => knex('vw_etapas_exercicio')
    .where({ id_exercicio: id })
    .orderBy('ordem', 'asc')

// ---| Funções de Consulta e Registro de Exercícios Realizados |---

// Função responsável por listar o histórico de exercícios realizados pelo estudante
const listarRealizados = async (idAluno) => knex('vw_exercicios_realizados_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('data_hora', 'desc')

// Função responsável por verificar se já existe uma realização registrada para a chave de idempotência informada
const buscarRealizacaoPorChave = async (idAluno, chave) => knex('tbl_aluno_exercicio')
    .where({
        id_aluno           : idAluno,
        chave_idempotencia : chave
    })
    .first()

// Função responsável por registrar a realização de um exercício ignorando duplicidades pela chave de idempotência
const registrarRealizacao = async (idAluno, idExercicio, dataHora, chave) => {
    const [id] = await knex('tbl_aluno_exercicio')
        .insert({
            id_aluno           : idAluno,
            id_exercicio       : idExercicio,
            data_hora          : dataHora,
            chave_idempotencia : chave
        })
        .onConflict(['id_aluno', 'chave_idempotencia'])
        .ignore()

    return Number(id || 0)
}

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    listarEtapas,
    listarRealizados,
    buscarRealizacaoPorChave,
    registrarRealizacao
}