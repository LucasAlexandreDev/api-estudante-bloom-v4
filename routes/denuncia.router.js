/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo de denúncias e evidências do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express            = require('express')
const multer             = require('multer')
const controller         = require('../controller/integracao/instituicaoController')
const { enviarResposta } = require('../config/configMessages')

// ---| Inicialização do Roteador e Configuração de Upload de Evidências |---
const router = express.Router()

const tamanhoMaximo   = Number(process.env.UPLOAD_MAX_FILE_MB || 15) * 1024 * 1024
const tiposPermitidos = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'video/mp4',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav'
])

const upload = multer({
    storage    : multer.memoryStorage(),
    limits     : {
        fileSize : tamanhoMaximo,
        files    : 4,
        fields   : 30,
        parts    : 40
    },
    fileFilter : (request, arquivo, callback) => {
        if (!tiposPermitidos.has(String(arquivo.mimetype || '').toLowerCase())) {
            const error = new Error('Formato de evidencia nao permitido')
            error.code  = 'ARQUIVO_INVALIDO'
            return callback(error)
        }

        return callback(null, true)
    }
})

// ---| Middleware Auxiliar de Recebimento de Evidências |---

// Middleware responsável por validar e receber até 4 arquivos de evidência da denúncia
const receberEvidencias = (request, response, next) => {
    upload.array('arquivos', 4)(request, response, (error) => {
        if (!error) return next()

        if (error.code === 'LIMIT_FILE_SIZE') {
            return enviarResposta(response, 'CORPO_MUITO_GRANDE')
        }

        return enviarResposta(response, 'ARQUIVO_INVALIDO', {}, error.message)
    })
}

// ---| Rotas de Denúncias, Evidências e Mensagens |---
router.get('/catalogos', controller.listarCatalogosDenuncia)  // Rota responsável por listar os catálogos auxiliares de denúncia

// Rota responsável por registrar uma nova denúncia com até 4 arquivos de evidência anexados
router.post('/', receberEvidencias, (request, response, next) => {
    request.files = { arquivos: request.files || [] }
    return controller.criarDenuncia(request, response, next)
})

router.get('/',                                 controller.listarDenuncias)                   // Rota responsável por listar as denúncias do estudante
router.get('/:id',                              controller.obterDenuncia)                     // Rota responsável por obter os detalhes de uma denúncia pelo ID
router.get('/:id/evidencias/:idEvidencia',      controller.obterEvidenciaDenunciaEstudante)   // Rota responsável por baixar/visualizar uma evidência específica da denúncia
router.patch('/:id/identificar',                controller.identificarDenuncia)               // Rota responsável por identificar o autor de uma denúncia originalmente anônima
router.patch('/:id/encerrar',                   controller.encerrarDenuncia)                  // Rota responsável por encerrar uma denúncia
router.get('/:id/mensagens',                    controller.listarMensagensDenuncia)           // Rota responsável por listar as mensagens de acompanhamento da denúncia
router.post('/:id/mensagens',                   controller.enviarMensagemDenuncia)            // Rota responsável por enviar uma nova mensagem na denúncia

// ---| Export do Roteador |---
module.exports = router