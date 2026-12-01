/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas internas de integração de indicadores da turma no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos, Middlewares e Controllers |---
const express                         = require('express')
const autenticarIntegracaoInstituicao = require('../middleware/autenticarIntegracaoInstituicao')
const controller                      = require('../controller/integracao/indicadoresController')

// ---| Inicialização do Roteador e Autenticação Interna |---
const router = express.Router()

// Exige autenticação de integração institucional para acessar os indicadores agregados
router.use(autenticarIntegracaoInstituicao)

// ---| Rotas de Indicadores de Turma |---
router.get('/turmas/:idTurma', controller.obterIndicadoresTurma)  // Rota responsável por obter os indicadores anonimizados de uma turma pelo ID

// ---| Export do Roteador |---
module.exports = router