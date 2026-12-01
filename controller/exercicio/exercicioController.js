/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e registro de realização de exercícios pelos estudantes
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const exercicioDAO                           = require('../../model/DAO/exercicio/exercicioDAO')
const gamificacaoService                     = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno }  = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos } = require('../../utils/controllerHelpers')
const { validarId }                          = require('../../utils/validacao')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas de um registro de exercício realizado
const formatarRealizacao = (registro) => removerCampos(registro, ['id_aluno'])

// ---| Funções de Consulta e Registro de Exercícios |---

// Função responsável por listar todos os exercícios disponíveis no catálogo
const listar = async (request, response) => {
    try {
        const exercicios = await exercicioDAO.listar()

        return enviarResposta(
            response,
            'SUCESSO',
            { exercicios, total: exercicios.length }
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_exercicios') // 500
    }
}

// Função responsável por buscar os detalhes e etapas de um exercício específico pelo ID
const buscarPorId = async (request, response) => {
    try {
        const id        = Number(request.params.id)
        const exercicio = await exercicioDAO.buscarPorId(id)

        if (!exercicio) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        exercicio.etapas = await exercicioDAO.listarEtapas(id)

        return enviarResposta(response, 'SUCESSO', { exercicio }) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'buscar_exercicio') // 500
    }
}

// Função responsável por listar o histórico de exercícios realizados pelo estudante autenticado
const listarRealizados = async (request, response) => {
    try {
        const registros = (await exercicioDAO.listarRealizados(request.idAluno)).map(formatarRealizacao)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                realizacoes : registros,
                total       : registros.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_exercicios_realizados') // 500
    }
}

// Função responsável por registrar a conclusão de um exercício com controle de idempotência e XP
const registrarRealizacao = async (request, response) => {
    try {
        const idExercicio = Number(request.params.id)
        const chave       = request.get('Idempotency-Key')

        if (!validarId(idExercicio) || typeof chave !== 'string' || chave.trim().length < 8 || chave.length > 100) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Informe Idempotency-Key com 8 a 100 caracteres.'
            ) // 400
        }

        const exercicio = await exercicioDAO.buscarPorId(idExercicio)
        if (!exercicio) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        // Verifica se a chave de idempotência já foi utilizada anteriormente
        const chaveFinal = chave.trim()
        const existente  = await exercicioDAO.buscarRealizacaoPorChave(request.idAluno, chaveFinal)

        if (existente && Number(existente.id_exercicio) !== idExercicio) {
            return enviarResposta(
                response,
                'CONFLITO',
                {},
                'A chave Idempotency-Key ja foi utilizada em outro exercicio.'
            ) // 409
        }

        let id = existente
            ? Number(existente.id)
            : await exercicioDAO.registrarRealizacao(request.idAluno, idExercicio, new Date(), chaveFinal)

        const registro = existente || await exercicioDAO.buscarRealizacaoPorChave(request.idAluno, chaveFinal)
        if (!registro) return enviarResposta(response, 'ERRO_INTERNO') // 500

        // Registra a pontuação de gamificação vinculada à chave única da realização
        await gamificacaoService.registrarAcao(request.idAluno, 'EXERCICIO_REALIZADO', `EXERCICIO:${chaveFinal}`)

        const repeticao = Boolean(existente || !id)

        return enviarResposta(
            response,
            repeticao ? 'SUCESSO' : 'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                realizacao: {
                    id_realizacao         : Number(registro.id || id),
                    id_exercicio          : idExercicio,
                    nome_exercicio        : exercicio.nome,
                    data_hora             : registro.data_hora,
                    repeticao_idempotente : repeticao
                }
            })
        ) // 200 ou 201
    } catch (error) {
        return enviarErroInterno(response, error, 'registrar_exercicio') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    listarRealizados,
    registrarRealizacao
}