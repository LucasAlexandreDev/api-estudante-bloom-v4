/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta, atualização de perfil e registro de acesso do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Consulta e Atualização de Perfil |---

// Função responsável por buscar os dados completos do perfil do estudante na view correspondente
const buscarPorId = async (idAluno) => knex('vw_perfil_estudante')
    .where({ id_aluno: idAluno })
    .first()

// Função responsável por atualizar os dados cadastrais do estudante na tabela principal
const atualizar = async (idAluno, dados) => knex('tbl_aluno')
    .where({ id: idAluno })
    .update(dados)

// ---| Funções de Registro de Histórico de Acesso |---

// Função responsável por registrar uma abertura da Home, evitando gravar várias chamadas de uma mesma sessão
const registrarAcesso = async (idAluno, plataforma = null) => {
    const limiteSessao  = new Date(Date.now() - 15 * 60 * 1000)
    const acessoRecente = await knex('tbl_historico_acesso_aluno')
        .where({ id_aluno: idAluno })
        .where('data_hora_acesso', '>=', limiteSessao)
        .first('id')

    if (acessoRecente) return false

    const plataformaNormalizada = String(plataforma || '').trim().slice(0, 40) || null

    await knex('tbl_historico_acesso_aluno').insert({
        id_aluno   : idAluno,
        origem     : 'aplicativo',
        plataforma : plataformaNormalizada
    })

    return true
}

// ---| Export das Funções |---
module.exports = {
    buscarPorId,
    atualizar,
    registrarAcesso
}