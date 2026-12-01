/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de exercícios e realizações do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/exercicio/exercicioController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Exercícios e Realizações |---
router.get('/',                controller.listar)               // Rota responsável por listar todos os exercícios disponíveis
router.get('/realizados',      controller.listarRealizados)     // Rota responsável por listar o histórico de exercícios realizados pelo estudante
router.get('/:id',             controller.buscarPorId)          // Rota responsável por obter os detalhes e etapas de um exercício pelo ID
router.post('/:id/realizacoes', controller.registrarRealizacao)  // Rota responsável por registrar a conclusão de um exercício pelo estudante

// ---| Export do Roteador |---
module.exports = router