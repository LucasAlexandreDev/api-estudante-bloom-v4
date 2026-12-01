/*****************************************************************************
 * Objective  : Arquivo responsável pelo gerenciamento de tarefas, configurações e ciclos Pomodoro do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                                     = require('../../model/database_config/knexConfig')
const tarefaDAO                                = require('../../model/DAO/pomodoro/tarefaDAO')
const gamificacaoService                       = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno }    = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos }   = require('../../utils/controllerHelpers')
const { validarId, textoValido }               = require('../../utils/validacao')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas do objeto de tarefa
const formatarTarefa = (tarefa) => removerCampos(
    tarefa,
    ['id_aluno', 'id_status_tarefa']
)

// Função responsável por remover chaves internas da configuração do timer Pomodoro
const formatarConfiguracao = (configuracao) => removerCampos(
    configuracao,
    ['id_aluno', 'id_tarefa', 'id_pomodoro_tarefa']
)

// ---| Funções de Gerenciamento de Tarefas e Ciclos Pomodoro |---

// Função responsável por listar as predefinições de tempo do Pomodoro disponíveis
const listarConfiguracoes = async (request, response) => {
    try {
        const configuracoes = await tarefaDAO.listarConfiguracoes()

        return enviarResposta(
            response,
            'SUCESSO',
            {
                configuracoes : configuracoes,
                total         : configuracoes.length
            }
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_configuracoes_pomodoro') // 500
    }
}

// Função responsável por listar as tarefas Pomodoro do estudante com percentual e configuração vinculada
const listarTarefas = async (request, response) => {
    try {
        const tarefasBanco = await tarefaDAO.listar(request.idAluno)

        const tarefas = await Promise.all(
            tarefasBanco.map(async (tarefa) => {
                const configuracao = await tarefaDAO.buscarConfiguracao(tarefa.id_tarefa, request.idAluno)
                const percentual   = await tarefaDAO.buscarPercentual(tarefa.id_tarefa, request.idAluno)

                return {
                    ...formatarTarefa(tarefa),
                    percentual_concluido : percentual,
                    configuracao         : configuracao ? formatarConfiguracao(configuracao) : null
                }
            })
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                tarefas : tarefas,
                total   : tarefas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_tarefas_pomodoro') // 500
    }
}

// Função responsável por cadastrar uma nova tarefa Pomodoro para o estudante
const criarTarefa = async (request, response) => {
    try {
        const dados = request.body || {}

        // Valida nome, quantidade mínima de ciclos e identificador opcional da configuração Pomodoro
        if (
            !textoValido(dados.nome, 100)
            || !Number.isInteger(Number(dados.ciclos_totais))
            || Number(dados.ciclos_totais) < 1
            || (dados.id_pomodoro !== undefined && !validarId(dados.id_pomodoro))
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Verifica se a configuração Pomodoro informada existe no banco
        if (dados.id_pomodoro && !await knex('tbl_pomodoro').where({ id: Number(dados.id_pomodoro) }).first()) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const idStatus = await tarefaDAO.buscarStatus('nao_iniciada')

        const id = await tarefaDAO.criar({
            tarefa: {
                nome              : dados.nome.trim(),
                ciclos_totais     : Number(dados.ciclos_totais),
                ciclos_concluidos : 0,
                id_aluno          : request.idAluno,
                id_status_tarefa  : idStatus
            },
            id_pomodoro: dados.id_pomodoro ? Number(dados.id_pomodoro) : null
        })

        const tarefa = await tarefaDAO.buscarPorId(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                tarefa: {
                    ...formatarTarefa(tarefa),
                    percentual_concluido : await tarefaDAO.buscarPercentual(id, request.idAluno),
                    configuracao         : formatarConfiguracao(await tarefaDAO.buscarConfiguracao(id, request.idAluno))
                }
            })
        ) // 201
    } catch (error) {
        return enviarErroInterno(response, error, 'criar_tarefa_pomodoro') // 500
    }
}

// Função responsável por atualizar dados e recalcular o status de uma tarefa Pomodoro existente
const atualizarTarefa = async (request, response) => {
    try {
        const id    = Number(request.params.id)
        const dados = request.body || {}

        if (
            !validarId(id)
            || !Object.keys(dados).length
            || Object.keys(dados).some((campo) => !['nome', 'ciclos_totais', 'id_pomodoro'].includes(campo))
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const atual = await tarefaDAO.buscarPorId(request.idAluno, id)
        if (!atual) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        if (dados.nome !== undefined && !textoValido(dados.nome, 100)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Impede reduzir ciclos_totais abaixo dos ciclos já concluídos pelo estudante
        if (
            dados.ciclos_totais !== undefined
            && (
                !Number.isInteger(Number(dados.ciclos_totais))
                || Number(dados.ciclos_totais) < 1
                || Number(dados.ciclos_totais) < Number(atual.ciclos_concluidos)
            )
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        if (dados.id_pomodoro !== undefined && !validarId(dados.id_pomodoro)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        if (dados.id_pomodoro !== undefined && !await knex('tbl_pomodoro').where({ id: Number(dados.id_pomodoro) }).first()) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const atualizacao = {}
        if (dados.nome !== undefined) {
            atualizacao.nome = dados.nome.trim()
        }

        // Recalcula o status da tarefa com base na nova meta de ciclos totais
        if (dados.ciclos_totais !== undefined) {
            const total               = Number(dados.ciclos_totais)
            atualizacao.ciclos_totais = total

            const status = total === Number(atual.ciclos_concluidos)
                ? 'concluida'
                : (Number(atual.ciclos_concluidos) > 0 ? 'andamento' : 'nao_iniciada')

            atualizacao.id_status_tarefa = await tarefaDAO.buscarStatus(status)
        }

        await tarefaDAO.atualizar(
            request.idAluno,
            id,
            atualizacao,
            dados.id_pomodoro === undefined ? undefined : Number(dados.id_pomodoro)
        )

        const tarefa       = await tarefaDAO.buscarPorId(request.idAluno, id)
        const configuracao = await tarefaDAO.buscarConfiguracao(id, request.idAluno)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                tarefa: {
                    ...formatarTarefa(tarefa),
                    percentual_concluido : await tarefaDAO.buscarPercentual(id, request.idAluno),
                    configuracao         : configuracao ? formatarConfiguracao(configuracao) : null
                }
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'atualizar_tarefa_pomodoro') // 500
    }
}

// Função responsável por excluir uma tarefa Pomodoro do estudante
const removerTarefa = async (request, response) => {
    try {
        const id = Number(request.params.id)

        if (!validarId(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        if (!await tarefaDAO.buscarPorId(request.idAluno, id)) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        await tarefaDAO.remover(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, { id_tarefa: id })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_tarefa_pomodoro') // 500
    }
}

// Função responsável por registrar a conclusão de um ciclo Pomodoro de forma idempotente e conceder XP
const concluirCiclo = async (request, response) => {
    try {
        const chave = request.get('Idempotency-Key')

        if (typeof chave !== 'string' || chave.trim().length < 8 || chave.length > 100) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Informe Idempotency-Key com 8 a 100 caracteres.'
            ) // 400
        }

        const id     = Number(request.params.id)
        const tarefa = await tarefaDAO.buscarPorId(request.idAluno, id)

        if (!tarefa) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const chaveFinal = chave.trim()
        const resultado  = await tarefaDAO.concluirCiclo(id, request.idAluno, chaveFinal)
        const repetido   = Number(resultado?.repeticao_idempotente || 0) === 1

        // A mesma chave e a mesma ação tornam a concessão de XP idempotente no banco
        await gamificacaoService.registrarAcao(
            request.idAluno,
            'CICLO_POMODORO_CONCLUIDO',
            `POMODORO:${chaveFinal}`
        )

        const atualizado   = await tarefaDAO.buscarPorId(request.idAluno, id)
        const configuracao = await tarefaDAO.buscarConfiguracao(id, request.idAluno)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                tarefa: {
                    ...formatarTarefa(atualizado),
                    percentual_concluido : await tarefaDAO.buscarPercentual(id, request.idAluno),
                    configuracao         : configuracao ? formatarConfiguracao(configuracao) : null
                },
                ciclo_registrado      : !repetido,
                repeticao_idempotente : repetido
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'concluir_ciclo_pomodoro') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listarConfiguracoes,
    listarTarefas,
    criarTarefa,
    atualizarTarefa,
    removerTarefa,
    concluirCiclo
}