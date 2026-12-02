/*****************************************************************************
 * Objective  : Arquivo responsável por calcular indicadores coletivos sem expor registros individuais
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                                                                 = require('../../model/database_config/knexConfig')
const { enviarResposta, enviarErroInterno }                                = require('../../config/configMessages')
const { calcularPontuacaoIndicador, normalizarPontuacao, ehAcessoNoturno } = require('../../utils/indicadores')

// ---| Funções Auxiliares |---

// Função responsável por extrair e validar o intervalo de datas da consulta (padrão de 30 dias)
const obterPeriodo = (request) => {
    const fim          = request.query.fim || new Date().toISOString().slice(0, 10)
    const inicioPadrao = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
    const inicio       = request.query.inicio || inicioPadrao

    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(inicio)) || !/^\d{4}-\d{2}-\d{2}$/.test(String(fim)) || inicio > fim) {
        return null
    }

    return { inicio, fim }
}

// ---| Funções de Cálculo de Indicadores Coletivos |---

// Função responsável por consolidar métricas de bem-estar, fatores de impacto e uso noturno de uma turma
const obterIndicadoresTurma = async (request, response) => {
    const idTurma = Number(request.params.idTurma)
    const periodo = obterPeriodo(request)

    if (!Number.isInteger(idTurma) || idTurma <= 0 || !periodo) {
        return enviarResposta(response, 'DADOS_INVALIDOS') // 400
    }

    try {
        // Consulta os estudantes ativos matriculados na turma
        const alunosMatriculados = await knex('tbl_matricula')
            .where({ id_turma: idTurma, ativa: 1 })
            .distinct('id_aluno')

        const idsAlunosMatriculados = alunosMatriculados.map((item) => Number(item.id_aluno))
        const totalMatriculados     = idsAlunosMatriculados.length

        // Os IDs dos alunos existem somente dentro desta rotina e nunca saem na resposta
        const avaliacoes = totalMatriculados ? await knex('vw_avaliacoes_materia_estudante')
            .where({ id_turma: idTurma })
            .whereIn('id_aluno', idsAlunosMatriculados)
            .whereBetween('data_avaliacao', [periodo.inicio, periodo.fim])
            .select('id_avaliacao_materia', 'id_aluno', 'data_hora_registro', 'categoria_analitica')
            .orderBy('data_hora_registro', 'desc') : []

        const alunosRespondentes = new Set(avaliacoes.map((item) => Number(item.id_aluno)))
        const amostra            = alunosRespondentes.size
        // Exige pelo menos um terço dos matriculados ativos (arredondado para cima).
        // O piso opcional permite proteger turmas pequenas em produção.
        const pisoPrivacidade = Number(process.env.INDICADORES_PISO_PRIVACIDADE ?? 1)
        if (!Number.isSafeInteger(pisoPrivacidade) || pisoPrivacidade < 1) {
            throw new Error('INDICADORES_PISO_PRIVACIDADE deve ser um inteiro positivo.')
        }
        const minimo = Math.max(pisoPrivacidade, Math.ceil(totalMatriculados / 3))

        // Não devolve contagens de respondentes nem indicadores quando a amostra é insuficiente.
        if (totalMatriculados === 0 || amostra < minimo) {
            return enviarResposta(response, 'SUCESSO', {
                turma                  : { id: idTurma },
                periodo                : periodo,
                amostra_suficiente     : false,
                regra_privacidade      : { minimo_alunos: minimo, dados_suprimidos: true },
                distribuicao_bem_estar : null,
                participacao           : null,
                indicadores            : []
            }) // 200
        }

        // Para a distribuição emocional, considera-se a última avaliação de cada aluno no período
        const ultimaPorAluno = new Map()
        avaliacoes.forEach((item) => {
            const idAluno = Number(item.id_aluno)
            if (!ultimaPorAluno.has(idAluno)) {
                ultimaPorAluno.set(idAluno, String(item.categoria_analitica || '').toLowerCase())
            }
        })

        const categorias   = ['bem', 'atencao', 'regular', 'alerta']
        const distribuicao = {}

        categorias.forEach((categoria) => {
            const quantidade        = [...ultimaPorAluno.values()].filter((valor) => valor === categoria).length
            distribuicao[categoria] = Number(((quantidade / amostra) * 100).toFixed(2))
        })

        // Consulta fatores de impacto e influências vinculados às avaliações do período
        const idsAvaliacoes = avaliacoes.map((item) => Number(item.id_avaliacao_materia))
        let impactos        = []
        let influencias     = []

        if (idsAvaliacoes.length) {
            impactos = await knex('tbl_avaliacao_fator_impacto as relacao')
                .join('tbl_fator_impacto as fator', 'fator.id', 'relacao.id_fator_impacto')
                .whereIn('relacao.id_avaliacao_materia', idsAvaliacoes)
                .select('relacao.id_avaliacao_materia', 'fator.codigo', 'fator.nome')

            influencias = await knex('tbl_avaliacao as relacao')
                .whereIn('relacao.id_avaliacao_materia', idsAvaliacoes)
                .select('relacao.id_avaliacao_materia', 'relacao.id_fator_influencia')
        }

        // Agrupa a quantidade de fatores de influência distintos por avaliação
        const quantidadeInfluenciasPorAvaliacao = new Map()
        influencias.forEach((item) => {
            const idAvaliacao = Number(item.id_avaliacao_materia)
            if (!quantidadeInfluenciasPorAvaliacao.has(idAvaliacao)) {
                quantidadeInfluenciasPorAvaliacao.set(idAvaliacao, new Set())
            }
            quantidadeInfluenciasPorAvaliacao.get(idAvaliacao).add(Number(item.id_fator_influencia))
        })

        // Agrega pontuações, avaliações e estudantes únicos por código de indicador
        const avaliacaoPorId = new Map(avaliacoes.map((item) => [Number(item.id_avaliacao_materia), item]))
        const metricas       = new Map()

        impactos.forEach((item) => {
            const codigo = String(item.codigo || '')
            if (!codigo) return

            const idAvaliacao = Number(item.id_avaliacao_materia)
            if (!metricas.has(codigo)) {
                metricas.set(codigo, {
                    codigo          : codigo,
                    nome            : item.nome,
                    pontuacao_total : 0,
                    avaliacoes      : new Set(),
                    alunos          : new Set()
                })
            }

            const registro             = metricas.get(codigo)
            const avaliacao            = avaliacaoPorId.get(idAvaliacao)
            const quantidadeAuxiliares = quantidadeInfluenciasPorAvaliacao.get(idAvaliacao)?.size || 0

            registro.pontuacao_total += calcularPontuacaoIndicador(true, quantidadeAuxiliares)
            registro.avaliacoes.add(idAvaliacao)
            if (avaliacao) registro.alunos.add(Number(avaliacao.id_aluno))
        })

        // Formata os indicadores autorrelatados com médias e percentuais normalizados
        const indicadores = [...metricas.values()].map((registro) => {
            const totalAvaliacoes        = registro.avaliacoes.size
            const media                  = totalAvaliacoes ? registro.pontuacao_total / totalAvaliacoes : 0
            const percentualRespondentes = amostra ? (registro.alunos.size / amostra) * 100 : 0
            const percentualTurma        = totalMatriculados ? (registro.alunos.size / totalMatriculados) * 100 : 0

            return {
                codigo                        : registro.codigo === 'qualidade_de_sono' ? 'qualidade_sono_autorrelatada' : registro.codigo,
                nome                          : registro.codigo === 'qualidade_de_sono' ? 'Qualidade do sono (autorrelato)' : registro.nome,
                fonte                         : 'avaliacao_do_estudante',
                mapeamento_painel             : {
                    panorama : registro.codigo === 'sobrecarga_academica' ? 'estresse_academico' : (registro.codigo === 'ansiedade' ? 'ansiedade_estudos' : registro.codigo),
                    turmas   : registro.codigo
                },
                pontuacao_total               : registro.pontuacao_total,
                pontuacao_media               : Number(media.toFixed(2)),
                percentual_normalizado        : normalizarPontuacao(media),
                avaliacoes_com_indicador      : totalAvaliacoes,
                estudantes_com_indicador      : registro.alunos.size,
                percentual_entre_respondentes : Number(percentualRespondentes.toFixed(2)),
                percentual_da_turma           : Number(percentualTurma.toFixed(2))
            }
        })

        // A qualidade do sono do painel institucional também possui um indicador comportamental
        // Ele mede acessos noturnos ao aplicativo, sem afirmar diagnóstico ou qualidade clínica do sono
        const acessos = idsAlunosMatriculados.length
            ? await knex('tbl_historico_acesso_aluno')
                .whereIn('id_aluno', idsAlunosMatriculados)
                .whereBetween('data_hora_acesso', [`${periodo.inicio} 00:00:00`, `${periodo.fim} 23:59:59`])
                .select('id_aluno', 'data_hora_acesso')
            : []

        const alunosComAcessoNoturno = new Set(
            acessos.filter((item) => ehAcessoNoturno(item.data_hora_acesso)).map((item) => Number(item.id_aluno))
        )

        indicadores.push({
            codigo                        : 'qualidade_sono',
            nome                          : 'Qualidade do sono',
            fonte                         : 'acessos_apos_22h',
            descricao                     : 'Percentual de estudantes com ao menos um acesso ao aplicativo entre 22h e antes das 6h no periodo.',
            polaridade_positiva           : false,
            estudantes_com_acesso_noturno : alunosComAcessoNoturno.size,
            percentual_da_turma           : totalMatriculados ? Number(((alunosComAcessoNoturno.size / totalMatriculados) * 100).toFixed(2)) : 0
        })

        // Retorna os indicadores consolidados e anonimizados da turma
        return enviarResposta(response, 'SUCESSO', {
            turma                  : { id: idTurma },
            periodo                : periodo,
            amostra_suficiente     : true,
            regra_privacidade      : { minimo_alunos: minimo, dados_suprimidos: false },
            participacao           : {
                estudantes_respondentes : amostra,
                estudantes_matriculados : totalMatriculados,
                percentual              : Number(((amostra / totalMatriculados) * 100).toFixed(2)),
                total_avaliacoes        : avaliacoes.length
            },
            bem_estar              : {
                indice_bem_estar : distribuicao.bem,
                distribuicao     : distribuicao
            },
            distribuicao_bem_estar : distribuicao,
            indicadores            : indicadores
        }) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'indicadores_consolidados_turma') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obterIndicadoresTurma
}