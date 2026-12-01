/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta de catálogo, inventário e customização da capivara do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                  = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')

// ---| Funções de Consulta de Catálogo, Inventário e Itens Equipados |---

// Função responsável por listar todas as peças disponíveis no catálogo da capivara
const listarCatalogo = async () => knex('vw_catalogo_capivara_estudante')
    .orderBy('id_peca_capivara', 'asc')

// Função responsável por listar as peças adquiridas/desbloqueadas no inventário do estudante
const listarInventario = async (idAluno) => knex('vw_inventario_capivara_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('id_peca_capivara', 'asc')

// Função responsável por listar as peças atualmente equipadas na capivara do estudante
const listarEquipadas = async (idAluno) => knex('vw_pecas_capivara_equipadas_estudante')
    .where({ id_aluno: idAluno })

// Função responsável por buscar os detalhes de uma peça específica do catálogo pelo ID
const buscarPeca = async (idPeca) => knex('vw_catalogo_capivara_estudante')
    .where({ id_peca_capivara: idPeca })
    .first()

// Função responsável por verificar via SQL Function se uma peça está desbloqueada para o estudante
const estaDesbloqueada = async (idAluno, idPeca) => {
    const resultado = await knex.raw(
        'SELECT fn_peca_capivara_desbloqueada(?, ?) AS desbloqueada',
        [idAluno, idPeca]
    )

    return Number(resultado?.[0]?.[0]?.desbloqueada || 0) === 1
}

// ---| Funções de Customização (Equipar e Desequipar Peças) |---

// Função responsável por equipar uma peça na capivara do estudante via stored procedure
const equipar = async (idAluno, idPeca, categoria) => executarProcedure(
    'sp_equipar_peca_capivara',
    [idAluno, idPeca, categoria]
)

// Função responsável por remover a peça equipada de uma categoria específica via stored procedure
const desequipar = async (idAluno, categoria) => executarProcedure(
    'sp_remover_peca_capivara',
    [idAluno, categoria]
)

// ---| Export das Funções |---
module.exports = {
    listarCatalogo,
    listarInventario,
    listarEquipadas,
    buscarPeca,
    estaDesbloqueada,
    equipar,
    desequipar
}