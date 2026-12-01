/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de preferências do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/preferencia/preferenciaController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Preferências do Estudante |---
router.get('/',   controller.obter)      // Rota responsável por obter as preferências configuradas do estudante
router.patch('/', controller.atualizar)  // Rota responsável por atualizar as preferências do estudante

// ---| Export do Roteador |---
module.exports = router