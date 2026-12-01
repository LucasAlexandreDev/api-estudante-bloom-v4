/*****************************************************************************
 * Objective  : Arquivo responsável por agrupar e proteger todos os módulos de rotas da API de Estudante Bloom V3
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos, Middlewares e Roteadores |---
const express               = require('express')
const autenticarUsuario     = require('../middleware/autenticarUsuario')
const exigirPerfilEstudante = require('../middleware/exigirPerfilEstudante')
const autenticacaoRouter    = require('./autenticacao.router')
const armazenamentoRouter   = require('./armazenamento.router')

// ---| Inicialização do Roteador Principal |---
const router = express.Router()

// ---| Rotas Públicas e de Integração Interna |---

// Cadastro, login, recuperação e validação de token pertencem à API de Autenticação
router.use('/autenticacao', autenticacaoRouter)

// A API de Instituição usa este endpoint interno para receber somente agregados anonimizados
router.use('/integracao-instituicao/indicadores', require('./integracaoIndicadores.router'))

// ---| Barreira de Autenticação e Autorização do Estudante |---

// Todas as rotas funcionais abaixo exigem token válido e perfil de estudante
router.use(autenticarUsuario, exigirPerfilEstudante)

// ---| Rotas Funcionais Protegidas do Estudante |---
router.use('/arquivos',     armazenamentoRouter)
router.use('/inicio',       require('./inicio.router'))
router.use('/perfil',       require('./perfil.router'))
router.use('/instituicoes', require('./instituicao.router'))
router.use('/academico',    require('./academico.router'))
router.use('/aulas',        require('./aulas.router'))
router.use('/avaliacoes',   require('./avaliacao.router'))
router.use('/eventos',      require('./eventos.router'))
router.use('/feed',         require('./feed.router'))
router.use('/redes-apoio',  require('./redeApoio.router'))
router.use('/denuncias',    require('./denuncia.router'))
router.use('/diarios',      require('./diario.router'))
router.use('/calendario',   require('./calendario.router'))
router.use('/pomodoro',     require('./pomodoro.router'))
router.use('/anotacoes',    require('./anotacao.router'))
router.use('/exercicios',   require('./exercicio.router'))
router.use('/gamificacao',  require('./gamificacao.router'))
router.use('/capivara',     require('./capivara.router'))
router.use('/musicas',      require('./musica.router'))
router.use('/chatbot',      require('./chatbot.router'))
router.use('/notificacoes', require('./notificacao.router'))
router.use('/preferencias', require('./preferencia.router'))
router.use('/catalogos',    require('./catalogo.router'))

// ---| Export do Roteador Principal |---
module.exports = router