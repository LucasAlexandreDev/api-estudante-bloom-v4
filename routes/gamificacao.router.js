/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de gamificação, conquistas e histórico de XP do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/gamificacao/gamificacaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Gamificação e XP do Estudante |---
router.get('/resumo',       controller.obterResumo)        // Rota responsável por obter o resumo de nível, XP total e progresso do estudante
router.get('/conquistas',   controller.listarConquistas)   // Rota responsável por listar as conquistas do catálogo e o progresso do estudante
router.get('/historico-xp', controller.listarHistoricoXP)  // Rota responsável por listar o histórico de ganhos de XP do estudante

// ---| Export do Roteador |---
module.exports = router