/***************************************************************************** 
 * Objective  : Arquivo responsável por organizar as rotas do módulo de perfil e mídias do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express              = require('express')
const controller           = require('../controller/perfil/perfilController')
const { criarUploadMidia } = require('../middleware/uploadMidia')

// ---| Configuração de Upload de Mídia e Inicialização do Roteador |---
const uploadPerfil = criarUploadMidia([
    { name: 'foto_de_perfil', maxCount: 1, tipo: 'imagem' },
    { name: 'url_banner',     maxCount: 1, tipo: 'imagem' }
])

const router = express.Router()

// ---| Rotas de Perfil do Estudante |---
router.get('/',   controller.obterPerfil)                    // Rota responsável por obter os dados do perfil do estudante autenticado
router.patch('/', uploadPerfil, controller.atualizarPerfil)  // Rota responsável por atualizar os dados, foto de perfil e banner do estudante

// ---| Export do Roteador |---
module.exports = router