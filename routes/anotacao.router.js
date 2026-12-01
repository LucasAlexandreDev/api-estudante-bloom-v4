/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas de anotações do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express              = require('express')
const controller           = require('../controller/anotacao/anotacaoController')
const { criarUploadMidia } = require('../middleware/uploadMidia')

// ---| Configuração de Upload de Mídia e Inicialização do Roteador |---
const uploadAnotacao = criarUploadMidia([
    { name: 'icone', maxCount: 1, tipo: 'imagem' }
])

const router = express.Router()

// ---| Rotas de Anotações do Estudante |---
router.get('/',       controller.listar)                     // Rota responsável por listar todas as anotações do estudante
router.get('/:id',    controller.buscarPorId)                // Rota responsável por buscar uma anotação específica pelo ID
router.post('/',      uploadAnotacao, controller.criar)      // Rota responsável por criar uma nova anotação com ícone opcional
router.patch('/:id',  uploadAnotacao, controller.atualizar)  // Rota responsável por atualizar uma anotação existente pelo ID
router.delete('/:id', controller.remover)                    // Rota responsável por excluir uma anotação pelo ID

// ---| Export do Roteador |---
module.exports = router