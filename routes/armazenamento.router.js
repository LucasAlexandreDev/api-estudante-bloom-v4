/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas de upload e download de arquivos no armazenamento do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express            = require('express')
const multer             = require('multer')
const controller         = require('../controller/armazenamento/armazenamentoController')
const { enviarResposta } = require('../config/configMessages')
const exigirDiarioEmArquivo = require('../middleware/exigirDiarioEmArquivo')

// ---| Configuração do Multer e Inicialização do Roteador |---
const limite = Number(process.env.UPLOAD_MAX_FILE_MB || 15) * 1024 * 1024

const upload = multer({
    storage : multer.memoryStorage(),
    limits  : {
        fileSize : limite,
        files    : 1
    }
})

const router = express.Router()

// ---| Middleware Auxiliar de Validação de Upload |---

// Middleware responsável por processar o envio de arquivo único e tratar erros de limite ou formato inválido
const processarUploadUnico = (request, response, next) => {
    upload.single('file')(request, response, (error) => {
        if (error) {
            const codigoErro = error.code === 'LIMIT_FILE_SIZE'
                ? 'CORPO_MUITO_GRANDE'
                : 'ARQUIVO_INVALIDO'

            return enviarResposta(response, codigoErro)
        }

        return next()
    })
}

// ---| Rotas de Armazenamento de Arquivos |---
router.post('/upload',      processarUploadUnico, controller.enviar)  // Rota responsável por receber o upload de um arquivo
router.get('/:nomeArquivo', exigirDiarioEmArquivo, controller.baixar)                        // Rota responsável por baixar um arquivo pelo nome

// ---| Export do Roteador |---
module.exports = router