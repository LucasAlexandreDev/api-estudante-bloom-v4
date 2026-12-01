/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas de consulta dinâmica dos catálogos auxiliares do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/modulo/catalogoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Consulta de Catálogos |---

// Rota responsável por listar os registros de um catálogo auxiliar específico informado pelo parâmetro de rota
router.get('/:catalogo', (request, response, next) => {
    return controller.listar(request.params.catalogo)(request, response, next)
})

// ---| Export do Roteador |---
module.exports = router