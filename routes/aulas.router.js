/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de aulas do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas do Módulo de Aulas |---
router.get('/',    controller.listarAulas)  // Rota responsável por listar as aulas
router.get('/:id', controller.obterAula)    // Rota responsável por obter os detalhes de uma aula pelo ID

// ---| Export do Roteador |---
module.exports = router