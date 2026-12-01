/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas de consulta de catálogo, inventário e customização da capivara do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/capivara/capivaraController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Consulta de Catálogo, Inventário e Peças Equipadas |---
router.get('/catalogo',   controller.obterCatalogo)    // Rota responsável por listar todas as peças disponíveis no catálogo da capivara
router.get('/inventario', controller.obterInventario)  // Rota responsável por listar as peças desbloqueadas no inventário do estudante
router.get('/equipadas',  controller.obterEquipadas)   // Rota responsável por listar as peças atualmente equipadas na capivara do estudante

// ---| Rotas de Customização (Equipar e Desequipar Peças) |---
router.post('/pecas/:idPeca/equipar',             controller.equipar)     // Rota responsável por equipar uma peça específica na capivara do estudante
router.delete('/categorias/:idCategoria/equipada', controller.desequipar)  // Rota responsável por desequipar a peça de uma categoria específica

// ---| Export do Roteador |---
module.exports = router