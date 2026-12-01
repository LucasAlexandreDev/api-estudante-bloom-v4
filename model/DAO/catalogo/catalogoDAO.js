/*****************************************************************************
 * Objective  : Arquivo responsável pelo mapeamento e consulta dinâmica das tabelas de catálogos auxiliares
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Mapeamento de Catálogos Auxiliares |---
const CATALOGOS = {
    humores            : { tabela: 'tbl_humor',              campos: ['id', 'nome', 'icone_url'] },
    fatoresImpacto     : { tabela: 'tbl_fator_impacto',      campos: ['id', 'nome'] },
    statusTarefa       : { tabela: 'tbl_status_tarefa',      campos: ['id', 'nome'] },
    categoriasAnotacao : { tabela: 'tbl_categoria_anotacao', campos: ['id', 'nome', 'descricao', 'url_foto_capa'] },
    categoriasMusica   : { tabela: 'tbl_categoria_musica',   campos: ['id', 'nome'] },
    categoriasPeca     : { tabela: 'tbl_categoria_peca',     campos: ['id', 'nome'] },
    tiposConquista     : { tabela: 'tbl_tipo_conquista',     campos: ['id', 'nome'] },
    titulos            : { tabela: 'tbl_titulo',             campos: ['id', 'nome', 'url_icone', 'id_conquista'] }
}

// ---| Funções de Consulta de Catálogos |---

// Função responsável por consultar os registros de um catálogo mapeado ordenados por ID
const listar = async (catalogo) => {
    const configuracao = CATALOGOS[catalogo]
    if (!configuracao) return null

    return knex(configuracao.tabela)
        .select(configuracao.campos)
        .orderBy('id', 'asc')
}

// ---| Export das Funções |---
module.exports = {
    listar,
    CATALOGOS
}