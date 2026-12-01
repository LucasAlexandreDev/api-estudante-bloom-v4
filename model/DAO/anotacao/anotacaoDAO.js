/*****************************************************************************
 * Objective  : Arquivo responsável pela manipulação de dados das anotações do estudante no banco de dados
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Manipulação de Anotações no Banco de Dados |---

// Função responsável por listar todas as anotações de um estudante ordenadas pela última atualização
const listar = async (idAluno) => knex('vw_anotacoes_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('ultima_atualizacao', 'desc')

// Função responsável por buscar uma anotação específica pelo identificador do estudante e da anotação
const buscarPorId = async (idAluno, id) => knex('vw_anotacoes_estudante')
    .where({
        id_aluno    : idAluno,
        id_anotacao : id
    })
    .first()

// Função responsável por inserir uma nova anotação na tabela e retornar o ID gerado
const criar = async (dados) => {
    const [id] = await knex('tbl_anotacao').insert(dados)
    return id
}

// Função responsável por atualizar os dados de uma anotação pertencente ao estudante
const atualizar = async (idAluno, id, dados) => knex('tbl_anotacao')
    .where({
        id       : id,
        id_aluno : idAluno
    })
    .update(dados)

// Função responsável por excluir uma anotação pertencente ao estudante
const remover = async (idAluno, id) => knex('tbl_anotacao')
    .where({
        id       : id,
        id_aluno : idAluno
    })
    .del()

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    criar,
    atualizar,
    remover
}