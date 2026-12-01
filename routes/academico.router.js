/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo acadêmico do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/integracao/instituicaoController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas do Módulo Acadêmico |---
router.get('/cursos',        controller.listarCursos)        // Rota responsável por listar os cursos acadêmicos
router.get('/turmas',        controller.listarTurmas)        // Rota responsável por listar as turmas acadêmicas
router.get('/grade-horaria', controller.listarGradeHoraria)  // Rota responsável por listar a grade horária
router.get('/aulas',         controller.listarAulas)         // Rota responsável por listar as aulas
router.get('/aulas/:id',     controller.obterAula)           // Rota responsável por obter os detalhes de uma aula pelo ID

// ---| Export do Roteador |---
module.exports = router