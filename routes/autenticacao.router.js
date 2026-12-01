/*****************************************************************************
 * Objective  : Arquivo responsável por declarar os endpoints de autenticação do estudante e encaminhá-los para a API de Autenticação Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express       = require('express')
const { rateLimit } = require('express-rate-limit')
const controller    = require('../controller/autenticacao/autenticacaoController')
const exigirJSON    = require('../middleware/exigirJSON')
const autenticarUsuario = require('../middleware/autenticarUsuario')
const exigirPerfilEstudante = require('../middleware/exigirPerfilEstudante')

// ---| Inicialização do Roteador e Configuração de Rate Limit |---
const router = express.Router()

// Função auxiliar responsável por criar limitadores de requisições para cadastro, login e recuperação de senha
const limitar = (maximo) => rateLimit({
    windowMs        : 15 * 60 * 1000,
    limit           : maximo,
    standardHeaders : 'draft-7',
    legacyHeaders   : false,
    handler         : (request, response) => require('../config/configMessages').enviarResposta(response, 'LIMITE_TENTATIVAS')
})

// ---| Diagnóstico do Cadastro de Aluno |---

// Middleware responsável por registrar cada etapa da requisição para identificar onde o fluxo é interrompido
const registrarEtapaCadastro = (etapa) => (request, response, next) => {
    console.log('[Bloom][Estudante][CadastroAluno][ETAPA]', {
        etapa           : etapa,
        metodo          : request.method,
        rota            : request.originalUrl,
        contentType     : request.headers['content-type'],
        jsonReconhecido : request.is('application/json'),
        camposBody      : request.body && typeof request.body === 'object'
            ? Object.keys(request.body)
            : []
    })

    next()
}

// ---| Rotas de Cadastro |---

// Rota responsável pelo cadastro tradicional de aluno com diagnóstico dos middlewares aplicados
router.post(
    '/cadastro/aluno',
    registrarEtapaCadastro('ANTES_LIMITADOR'),
    limitar(10),
    registrarEtapaCadastro('APOS_LIMITADOR'),
    exigirJSON,
    registrarEtapaCadastro('APOS_EXIGIR_JSON'),
    controller.cadastroAluno
)

router.post('/cadastro/social', limitar(10), exigirJSON, controller.cadastroSocial)  // Rota responsável pelo cadastro via provedor social

// ---| Rotas de Login |---
router.post('/login',        limitar(10), exigirJSON, controller.login)        // Rota responsável pelo login tradicional do estudante
router.post('/login/social', limitar(10), exigirJSON, controller.loginSocial)  // Rota responsável pelo login via provedor social

// ---| Rotas de Biometria (gateway para a API de Autenticacao V4) |---
// Login biometrico e desafio sao publicos porque ainda nao existe JWT antes da autenticacao.
router.post('/biometria/desafios/login', limitar(8), exigirJSON, controller.biometriaDesafioLogin)
router.post('/biometria/login', limitar(8), exigirJSON, controller.biometriaLogin)

// Cadastro, preferencias e revogacao exigem sessao valida de estudante.
router.post('/biometria/dispositivos/desafios', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaDesafioCadastro)
router.post('/biometria/dispositivos', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaRegistrarDispositivo)
router.get('/biometria/dispositivos', autenticarUsuario, exigirPerfilEstudante, controller.biometriaListarDispositivos)
router.patch('/biometria/dispositivos/:idDispositivo/preferencias', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaAtualizarPreferencias)
router.delete('/biometria/dispositivos/:idDispositivo', limitar(8), autenticarUsuario, exigirPerfilEstudante, controller.biometriaRevogarDispositivo)
router.delete('/biometria/sessoes/atual', limitar(8), autenticarUsuario, exigirPerfilEstudante, controller.biometriaRevogarSessaoAtual)

// O desbloqueio do Diario exige JWT normal; a autorizacao adicional vem da API de Autenticacao.
router.post('/biometria/diario/desafios', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaDesafioDiario)
router.post('/biometria/diario/autorizar', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaAutorizarDiario)
router.post('/biometria/diario/senha', limitar(8), exigirJSON, autenticarUsuario, exigirPerfilEstudante, controller.biometriaAutorizarDiarioSenha)

// ---| Rotas de Recuperação de Senha |---
router.post('/recuperar-senha',                limitar(4),  exigirJSON, controller.solicitarRecuperacao)  // Rota responsável por solicitar código de recuperação de senha
router.post('/recuperar-senha/validar-codigo', limitar(10), exigirJSON, controller.validarCodigo)         // Rota responsável por validar o código de recuperação enviado
router.post('/recuperar-senha/redefinir',      limitar(10), exigirJSON, controller.redefinirSenha)        // Rota responsável por redefinir a senha do estudante

// ---| Rotas de Renovação de Token |---
router.post('/refrash-token', limitar(10), exigirJSON, controller.renovarToken)  // Rota legado de compatibilidade para renovação de token
router.post('/refresh-token', limitar(10), exigirJSON, controller.renovarToken)  // Rota responsável pela renovação do token de acesso

// ---| Rotas de Dados da Sessão Autenticada |---
router.get('/me', controller.obterMe)  // Rota responsável por retornar os dados do estudante autenticado

// ---| Export do Roteador |---
module.exports = router