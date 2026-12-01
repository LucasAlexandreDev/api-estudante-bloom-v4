/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de músicas, categorias e favoritos do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/musica/musicaController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Consulta de Músicas e Categorias |---
router.get('/buscar',     controller.buscar)            // Rota responsável por consultar músicas na Jamendo por categoria ou termo de pesquisa
router.get('/categorias', controller.listarCategorias)  // Rota responsável por listar as categorias de música cadastradas no Bloom

// ---| Rotas de Músicas Favoritas do Estudante |---
router.get('/favoritas',              controller.listarFavoritas)    // Rota responsável por listar as músicas favoritas do estudante autenticado
router.post('/favoritas',             controller.adicionarFavorita)  // Rota responsável por adicionar uma música aos favoritos do estudante
router.delete('/favoritas/:idMusica', controller.removerFavorita)    // Rota responsável por remover uma música dos favoritos do estudante

// ---| Export do Roteador |---
module.exports = router