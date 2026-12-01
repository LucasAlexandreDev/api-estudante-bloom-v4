/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de instituições e vínculos do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Instituições e Vínculos do Estudante |---
router.get('/',                    controller.listarInstituicoes)           // Rota responsável por listar as instituições vinculadas ao estudante
router.get('/codigo/:codigo',      controller.buscarInstituicaoPorCodigo)   // Rota responsável por buscar uma instituição pelo código de convite/identificação
router.post('/vinculos',           controller.vincularEstudante)            // Rota responsável por criar o vínculo entre o estudante e uma instituição
router.delete('/vinculos/:id',     controller.desvincularEstudante)         // Rota responsável por remover um vínculo institucional pelo ID
router.get('/:id/contexto',        controller.obterContextoInstituicao)     // Rota responsável por obter o contexto acadêmico do estudante na instituição
router.patch('/:id/preferencias',  controller.atualizarPreferenciasVinculo) // Rota responsável por atualizar as preferências do vínculo institucional

// ---| Export do Roteador |---
module.exports = router