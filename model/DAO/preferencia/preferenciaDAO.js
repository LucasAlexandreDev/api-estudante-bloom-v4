/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta, inicialização e atualização das preferências do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Consulta e Persistência de Preferências |---

// Função responsável por buscar as preferências configuradas do estudante na view correspondente
const buscar = async (idAluno) => knex('vw_preferencias_estudante')
    .where({ id_aluno: idAluno })
    .first()

// Função responsável por criar o registro padrão de preferências do estudante ignorando duplicidades
const criarPadrao = async (idAluno) => knex('tbl_preferencia_aluno')
    .insert({ id_aluno: idAluno })
    .onConflict('id_aluno')
    .ignore()

// Função responsável por atualizar as configurações de preferências do estudante
const atualizar = async (idAluno, dados) => knex('tbl_preferencia_aluno')
    .where({ id_aluno: idAluno })
    .update(dados)

// ---| Export das Funções |---
module.exports = {
    buscar,
    criarPadrao,
    atualizar
}