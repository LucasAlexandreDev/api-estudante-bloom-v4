/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de avaliação de aulas do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express              = require('express')
const controller           = require('../controller/avaliacao/avaliacaoController')
const { criarUploadMidia } = require('../middleware/uploadMidia')

// ---| Configuração de Upload de Mídia e Inicialização do Roteador |---
const upload = criarUploadMidia([
    { name: 'foto_arquivo',  maxCount: 1, tipo: 'imagem' },
    { name: 'audio_arquivo', maxCount: 1, tipo: 'audio' }
])

const router = express.Router()

// ---| Rotas de Avaliação de Aulas |---
router.get('/aulas',        controller.listar)             // Rota responsável por listar as avaliações de aula do estudante
router.get('/aulas/:id',    controller.buscarPorId)        // Rota responsável por buscar uma avaliação de aula pelo ID
router.post('/aulas',       upload, controller.criar)      // Rota responsável por registrar uma nova avaliação com foto e/ou áudio
router.patch('/aulas/:id',  upload, controller.atualizar)  // Rota responsável por atualizar uma avaliação de aula existente pelo ID
router.delete('/aulas/:id', controller.remover)            // Rota responsável por excluir uma avaliação de aula pelo ID

// ---| Export do Roteador |---
module.exports = router