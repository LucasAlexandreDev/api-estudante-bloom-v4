/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de redes de apoio e avaliações do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Redes de Apoio e Avaliações |---
router.get('/',                    controller.listarRedesApoio)         // Rota responsável por listar as redes de apoio disponíveis
router.get('/:id',                 controller.obterRedeApoio)           // Rota responsável por obter os detalhes de uma rede de apoio pelo ID
router.get('/:id/minha-avaliacao', controller.obterMinhaAvaliacaoRede)  // Rota responsável por obter a avaliação realizada pelo estudante na rede de apoio
router.post('/:id/avaliacoes',     controller.avaliarRedeApoio)         // Rota responsável por registrar ou atualizar a avaliação do estudante na rede de apoio

// ---| Export do Roteador |---
module.exports = router