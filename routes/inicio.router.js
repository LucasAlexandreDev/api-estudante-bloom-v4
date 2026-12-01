/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de início (Home) do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/inicio/inicioController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas do Módulo Início (Home) |---
router.get('/', controller.obterInicio)  // Rota responsável por carregar os dados consolidados da tela inicial do estudante

// ---| Export do Roteador |---
module.exports = router