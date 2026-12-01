/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de eventos e participação do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')
const pagamentoController = require('../controller/integracao/pagamentoEventoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas do Módulo de Eventos |---
router.get('/',                    controller.listarEventos)               // Rota responsável por listar os eventos institucionais disponíveis
router.get('/:id',                 controller.obterEvento)
router.post('/:id/pagamentos',     pagamentoController.criarPagamentoEvento)      // Inicia o pagamento Pix pelo gateway privado da API de Instituição
router.get('/:id/pagamentos/:idPagamento', pagamentoController.obterPagamentoEvento) // Consulta o pagamento do estudante pela API de Instituição
router.post('/:id/participacao',   controller.participarEvento)            // Rota responsável por registrar a participação do estudante em um evento
router.delete('/:id/participacao', controller.cancelarParticipacaoEvento)  // Rota responsável por cancelar a participação do estudante em um evento

// ---| Export do Roteador |---
module.exports = router