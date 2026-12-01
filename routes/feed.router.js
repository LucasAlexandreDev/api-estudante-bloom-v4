/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de feed, publicações, interações e comentários do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Publicações do Feed |---
router.get('/',                                 controller.listarFeed)                  // Rota responsável por listar as publicações do feed do estudante
router.get('/publicacoes/:id',                  controller.obterPublicacao)             // Rota responsável por obter os detalhes de uma publicação pelo ID
router.post('/publicacoes/:id/visualizacao',    controller.registrarLeituraPublicacao)  // Rota responsável por registrar a visualização/leitura da publicação
router.get('/publicacoes/:id/interacoes',       controller.listarInteracoes)          // Rota responsável por listar as interações de uma publicação
router.post('/publicacoes/:id/curtida',         controller.curtirPublicacao)            // Rota responsável por registrar curtida em uma publicação
router.delete('/publicacoes/:id/curtida',       controller.descurtirPublicacao)         // Rota responsável por remover curtida de uma publicação
router.post('/publicacoes/:id/comentarios',     controller.criarComentario)             // Rota responsável por criar um novo comentário em uma publicação
router.post('/publicacoes/:id/perguntas',       controller.criarPergunta)               // Rota responsável por enviar uma pergunta em uma publicação
router.get('/publicacoes/:id/minhas-perguntas', controller.listarMinhasPerguntas)       // Rota responsável por listar as perguntas feitas pelo estudante na publicação

// ---| Rotas de Comentários e Respostas |---
router.post('/comentarios/:id/curtida',         controller.curtirComentario)            // Rota responsável por registrar curtida em um comentário
router.delete('/comentarios/:id/curtida',       controller.descurtirComentario)         // Rota responsável por remover curtida de um comentário
router.post('/comentarios/:id/respostas',       controller.responderComentario)         // Rota responsável por responder a um comentário existente
router.delete('/comentarios/:id',               controller.removerComentario)           // Rota responsável por excluir um comentário pelo ID

// ---| Export do Roteador |---
module.exports = router