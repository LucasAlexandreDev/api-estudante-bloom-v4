/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de calendário, compromissos e etapas do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express              = require('express')
const controller           = require('../controller/calendario/calendarioController')
const { criarUploadMidia } = require('../middleware/uploadMidia')

// ---| Configuração de Upload de Mídia e Inicialização do Roteador |---
const uploadCompromisso = criarUploadMidia([
    { name: 'icone', maxCount: 1, tipo: 'imagem' }
])

const router = express.Router()

// ---| Rotas de Compromissos |---
router.get('/compromissos',              controller.listar)                        // Rota responsável por listar os compromissos do estudante
router.get('/compromissos/:id',          controller.buscarPorId)                   // Rota responsável por buscar um compromisso específico pelo ID
router.post('/compromissos',             uploadCompromisso, controller.criar)      // Rota responsável por criar um novo compromisso com ícone opcional
router.patch('/compromissos/:id',        uploadCompromisso, controller.atualizar)  // Rota responsável por atualizar um compromisso existente pelo ID
router.delete('/compromissos/:id',       controller.remover)                       // Rota responsável por excluir um compromisso pelo ID
router.post('/compromissos/:id/concluir', controller.concluir)                      // Rota responsável por concluir um compromisso e registrar experiência/humor

// ---| Rotas de Etapas dos Compromissos |---
router.get('/compromissos/:id/etapas',              controller.listarEtapas)    // Rota responsável por listar as etapas de um compromisso
router.post('/compromissos/:id/etapas',             controller.criarEtapa)      // Rota responsável por criar uma nova etapa para um compromisso
router.patch('/compromissos/:id/etapas/:idEtapa',   controller.atualizarEtapa)  // Rota responsável por atualizar o status de uma etapa específica
router.delete('/compromissos/:id/etapas/:idEtapa',  controller.removerEtapa)    // Rota responsável por remover uma etapa específica de um compromisso

// ---| Export do Roteador |---
module.exports = router