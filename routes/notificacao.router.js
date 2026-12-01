/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de notificações do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/notificacao/notificacaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Notificações do Estudante |---
router.get('/',            controller.listar)            // Rota responsável por listar as notificações do estudante
router.patch('/ler-todas', controller.marcarTodasLidas)  // Rota responsável por marcar todas as notificações como lidas
router.patch('/:id/ler',   controller.marcarLida)        // Rota responsável por marcar uma notificação específica como lida

// ---| Export do Roteador |---
module.exports = router