/*****************************************************************************
 * Objective  : Arquivo responsável por organizar as rotas do módulo Pomodoro, configurações e controle de ciclos do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const express    = require('express')
const controller = require('../controller/pomodoro/pomodoroController')

// ---| Inicialização do Roteador |---
const router = express.Router()

// ---| Rotas de Configurações Pomodoro |---
router.get('/configuracoes', controller.listarConfiguracoes)  // Rota responsável por listar as configurações de tempo Pomodoro disponíveis

// ---| Rotas de Tarefas e Ciclos Pomodoro |---
router.get('/tarefas',                     controller.listarTarefas)    // Rota responsável por listar as tarefas Pomodoro do estudante
router.post('/tarefas',                    controller.criarTarefa)      // Rota responsável por criar uma nova tarefa Pomodoro
router.patch('/tarefas/:id',               controller.atualizarTarefa)  // Rota responsável por atualizar uma tarefa Pomodoro pelo ID
router.delete('/tarefas/:id',              controller.removerTarefa)    // Rota responsável por remover uma tarefa Pomodoro pelo ID
router.post('/tarefas/:id/ciclos/concluir', controller.concluirCiclo)   // Rota responsável por registrar a conclusão de um ciclo Pomodoro da tarefa

// ---| Export do Roteador |---
module.exports = router