/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de diário do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express              = require('express')
const controller           = require('../controller/diario/diarioController')
const { criarUploadMidia } = require('../middleware/uploadMidia')
const exigirDiarioDesbloqueado = require('../middleware/exigirDiarioDesbloqueado')

// ---| Configuração de Upload de Mídia e Inicialização do Roteador |---
const uploadDiario = criarUploadMidia([
    { name: 'fotos', maxCount: 5, tipo: 'imagem' },
    { name: 'audio', maxCount: 1, tipo: 'audio' }
])

const router = express.Router()

// Para Android, valida a autorizacao temporaria antes de consultar, enviar ou alterar qualquer registro
router.use(exigirDiarioDesbloqueado)

// ---| Rotas de Diário do Estudante |---
router.get('/',       controller.listar)                   // Rota responsável por listar os registros de diário do estudante
router.get('/marca-paginas', controller.listarMarcaPaginas)   // Rota responsável por retornar os registros completos marcados, com filtros opcionais de nome e cor
router.get('/:id',    controller.buscarPorId)              // Rota responsável por buscar um registro específico de diário pelo ID
router.post('/',      uploadDiario, controller.criar)      // Rota responsável por criar um novo registro de diário com até 5 fotos e 1 áudio
router.patch('/:id',  uploadDiario, controller.atualizar)  // Rota responsável por atualizar um registro de diário existente pelo ID
router.delete('/:id', controller.remover)                  // Rota responsável por excluir um registro de diário pelo ID

// ---| Export do Roteador |---
module.exports = router