/*****************************************************************************
 * Objective  : Arquivo responsável por configurar a conexão da API do Estudante com o banco de dados MySQL do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('knex')

// ---| Configuração da Conexão com o Banco de Dados |---
const conexao = knex({
    client                   : 'mysql2',
    connection               : {
        host        : process.env.DB_HOST     || '127.0.0.1',
        port        : Number(process.env.DB_PORT || 3306),
        user        : process.env.DB_USER     || 'root',
        password    : process.env.DB_PASSWORD || '',
        database    : process.env.DB_NAME     || 'db_senai_bloom',
        charset     : 'utf8mb4',
        timezone    : 'Z',
        dateStrings : true
    },
    pool                     : {
        min                  : Number(process.env.DB_POOL_MIN || 0),
        max                  : Number(process.env.DB_POOL_MAX || 10),
        acquireTimeoutMillis : 10000,
        idleTimeoutMillis    : 30000
    },
    acquireConnectionTimeout : 10000
})

// ---| Export da Conexão |---
module.exports = conexao