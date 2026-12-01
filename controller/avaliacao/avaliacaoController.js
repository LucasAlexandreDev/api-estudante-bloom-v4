/*****************************************************************************
 * Objective  : Arquivo responsável por controlar o envio, consulta, atualização e exclusão das avaliações de aula do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs, Serviços e Utilitários |---
const avaliacaoDAO                                          = require('../../model/DAO/avaliacao/avaliacaoDAO')
const instituicaoService                                    = require('../../service/integracao/instituicaoService')
const armazenamentoService                                  = require('../../service/armazenamento/armazenamentoService')
const gamificacaoService                                    = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno }                 = require('../../config/configMessages')
const { normalizarCamposMultipart, converterBooleanoBanco } = require('../../utils/multipartFields')
const { calcularPontuacaoIndicador, normalizarPontuacao }   = require('../../utils/indicadores')

// ---| Funções Auxiliares de Interpretação, Validação e Montagem |---

// Função responsável por interpretar e converter strings JSON ou listas separadas por vírgula em array
const interpretarLista = (valor) => {
    if (Array.isArray(valor)) return valor
    if (valor === undefined || valor === null || valor === '') return []

    if (typeof valor === 'string') {
        try {
            const resultado = JSON.parse(valor)
            return Array.isArray(resultado) ? resultado : [valor]
        } catch (error) {
            return valor.split(',').map((item) => item.trim()).filter(Boolean)
        }
    }

    return []
}

// Função responsável por consultar e validar se a aula pertence a uma matrícula ativa do estudante
const obterAulaValidada = async (request, idAula) => {
    const resultado = await instituicaoService.requisitar(`/aulas/${idAula}`, {
        idAluno: request.idAluno
    })

    if (resultado.status < 200 || resultado.status >= 300) return null

    const resposta = resultado.body?.response || {}
    const aula     = resposta.aula || resposta.dados?.aula || null

    if (!aula || !aula.id_materia || !aula.id_materia_turma || !aula.id_matricula || !aula.data_aula) {
        return null
    }

    if (aula.status_avaliacao === 'futura') return null
    return aula
}

// Função responsável por validar os campos permitidos e regras de preenchimento da avaliação de aula
const validarCampos = (dados, criacao = false) => {
    const camposPermitidos = [
        'aula_id',
        'anonimo',
        'humor_selecionado',
        'relato_texto',
        'nivel_estresse',
        'influencias_aula',
        'impactos_dia',
        'idempotency_key'
    ]

    if (Object.keys(dados).some((campo) => !camposPermitidos.includes(campo))) return false
    if (criacao && (!dados.aula_id || !dados.humor_selecionado)) return false
    if (dados.relato_texto !== undefined && (typeof dados.relato_texto !== 'string' || dados.relato_texto.length > 1000)) return false
    if (dados.nivel_estresse !== undefined && (!Number.isInteger(Number(dados.nivel_estresse)) || Number(dados.nivel_estresse) < 0 || Number(dados.nivel_estresse) > 10)) return false
    if (dados.anonimo !== undefined && !['true', 'false', '1', '0', true, false, 1, 0].includes(dados.anonimo)) return false

    return true
}

// Função responsável por extrair os arquivos de foto e áudio anexados na requisição multipart
const obterArquivos = (request) => [
    ...(request.files?.foto_arquivo  || []).map((arquivo) => ({ campo: 'foto_arquivo',  arquivo })),
    ...(request.files?.audio_arquivo || []).map((arquivo) => ({ campo: 'audio_arquivo', arquivo }))
]

// Função responsável por montar o objeto detalhado da avaliação de aula com mídias e indicadores calculados
const montarDetalhe = async (idAluno, registro) => {
    if (!registro) return null

    const [fotos, impactos, influencias] = await Promise.all([
        avaliacaoDAO.listarFotos(idAluno, registro.id_avaliacao_materia),
        avaliacaoDAO.listarImpactos(idAluno, registro.id_avaliacao_materia),
        avaliacaoDAO.listarInfluencias(idAluno, registro.id_avaliacao_materia)
    ])

    const pontuacao = impactos.length ? calcularPontuacaoIndicador(true, influencias.length) : 0

    return {
        avaliacao: {
            id             : Number(registro.id_avaliacao_materia),
            data_aula      : registro.data_aula,
            data_avaliacao : registro.data_avaliacao,
            criada_em      : registro.data_hora_registro,
            anonima        : Boolean(Number(registro.anonima)),
            relato         : registro.descricao,
            nivel_estresse : registro.nivel_estresse === null ? null : Number(registro.nivel_estresse),
            humor          : {
                id        : Number(registro.id_humor),
                nome      : registro.humor,
                codigo    : registro.codigo_humor,
                categoria : registro.categoria_analitica,
                icone_url : registro.icone_humor
            }
        },
        aula: {
            id_materia_turma : Number(registro.id_materia_turma),
            id_aula          : registro.id_aula_ocorrencia ? Number(registro.id_aula_ocorrencia) : null,
            id_materia       : Number(registro.id_materia),
            disciplina       : registro.materia,
            sigla            : registro.sigla_materia,
            turma            : registro.turma,
            sala             : registro.sala
        },
        midias: {
            fotos     : fotos.map((foto) => ({ url: foto.url_foto })),
            audio_url : registro.audio_url
        },
        indicadores: {
            impactos_dia: impactos.map((item) => ({
                id                     : Number(item.id_fator_impacto),
                codigo                 : item.codigo_fator_impacto,
                nome                   : item.fator_impacto,
                pontuacao              : pontuacao,
                percentual_normalizado : normalizarPontuacao(pontuacao)
            })),
            influencias_aula: influencias.map((item) => ({
                id     : Number(item.id_fator_influencia),
                codigo : item.codigo_fator_influencia,
                nome   : item.fator_influencia
            }))
        }
    }
}

// ---| Funções de Controle de Endpoints (CRUD) |---

// Função responsável por listar as avaliações de aula do estudante com filtros de data, instituição e paginação
const listar = async (request, response) => {
    try {
        const limite = Math.min(100, Math.max(1, Number(request.query.limite || 30)))
        const offset = Math.max(0, Number(request.query.offset || 0))

        const registros = await avaliacaoDAO.listar(request.idAluno, {
            inicio        : request.query.inicio,
            fim           : request.query.fim,
            idInstituicao : request.query.instituicao_id,
            limite        : limite,
            offset        : offset
        })

        const itens = await Promise.all(
            registros.map((item) => montarDetalhe(request.idAluno, item))
        )

        return enviarResposta(response, 'SUCESSO', {
            avaliacoes: {
                itens,
                paginacao: {
                    limite     : limite,
                    offset     : offset,
                    retornados : itens.length
                }
            }
        })
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_avaliacoes_aula')
    }
}

// Função responsável por buscar os detalhes de uma avaliação de aula específica pelo ID
const buscarPorId = async (request, response) => {
    try {
        const registro = await avaliacaoDAO.buscarPorId(request.idAluno, Number(request.params.id))
        if (!registro) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO')

        return enviarResposta(response, 'SUCESSO', await montarDetalhe(request.idAluno, registro))
    } catch (error) {
        return enviarErroInterno(response, error, 'buscar_avaliacao_aula')
    }
}

// Função responsável por validar os dados, enviar mídias e registrar uma nova avaliação de aula
const criar = async (request, response) => {
    let arquivosEnviados = []
    let registroCriado   = false

    try {
        const dados            = normalizarCamposMultipart(request.body || {})
        dados.influencias_aula = interpretarLista(dados.influencias_aula)
        dados.impactos_dia     = interpretarLista(dados.impactos_dia)

        if (!validarCampos(dados, true)) return enviarResposta(response, 'DADOS_INVALIDOS')

        const aula = await obterAulaValidada(request, Number(dados.aula_id))
        if (!aula) {
            return enviarResposta(
                response,
                'RECURSO_NAO_ENCONTRADO',
                {},
                'A aula nao pertence a uma matricula ativa do estudante ou nao possui os dados obrigatorios.'
            )
        }

        const humor = await avaliacaoDAO.buscarHumor(dados.humor_selecionado)
        if (!humor) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'O humor selecionado nao existe no catalogo ativo.'
            )
        }

        const impactos    = await avaliacaoDAO.resolverFatores('tbl_fator_impacto', dados.impactos_dia)
        const influencias = await avaliacaoDAO.resolverFatores('tbl_fator_influencia', dados.influencias_aula)
        if (!impactos.length) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Selecione ao menos um impacto geral do dia.'
            )
        }

        arquivosEnviados = await armazenamentoService.enviarArquivos(request.idAluno, obterArquivos(request))

        const fotos = arquivosEnviados.filter((item) => item.campo === 'foto_arquivo').map((item) => item.url)
        const audio = arquivosEnviados.find((item) => item.campo === 'audio_arquivo')
        const chave = String(request.headers['idempotency-key'] || dados.idempotency_key || '').trim() || null

        const idAvaliacao = await avaliacaoDAO.criar({
            id_aluno           : request.idAluno,
            id_materia         : Number(aula.id_materia),
            id_matricula       : Number(aula.id_matricula),
            id_materia_turma   : Number(aula.id_materia_turma),
            id_aula_ocorrencia : aula.id_aula_ocorrencia ? Number(aula.id_aula_ocorrencia) : null,
            data_aula          : aula.data_aula,
            data_avaliacao     : new Intl.DateTimeFormat('sv-SE', {timeZone:process.env.BLOOM_TIMEZONE || 'America/Sao_Paulo'}).format(new Date()),
            id_humor           : Number(humor.id),
            anonima            : converterBooleanoBanco(dados.anonimo === undefined ? true : dados.anonimo),
            descricao          : dados.relato_texto || null,
            nivel_estresse     : dados.nivel_estresse === undefined || dados.nivel_estresse === '' ? null : Number(dados.nivel_estresse),
            chave_idempotencia : chave,
            audio_url          : audio?.url || null,
            fotos              : fotos,
            impactos           : impactos,
            influencias        : influencias
        })

        registroCriado = true

        await gamificacaoService.registrarAcao(request.idAluno, 'AVALIACAO_AULA', `AVALIACAO_AULA:${idAvaliacao}`)

        const registro = await avaliacaoDAO.buscarPorId(request.idAluno, idAvaliacao)

        return enviarResposta(response, 'RECURSO_CRIADO', await montarDetalhe(request.idAluno, registro))
    } catch (error) {
        if (!registroCriado && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }

        return enviarErroInterno(response, error, 'criar_avaliacao_aula')
    }
}

// Função responsável por atualizar os dados, indicadores e mídias de uma avaliação de aula existente
const atualizar = async (request, response) => {
    let arquivosEnviados = []

    try {
        const dados = normalizarCamposMultipart(request.body || {})
        if (!validarCampos(dados) || (!Object.keys(dados).length && !obterArquivos(request).length)) {
            return enviarResposta(response, 'DADOS_INVALIDOS')
        }

        const atual = await avaliacaoDAO.buscarPorId(request.idAluno, Number(request.params.id))
        if (!atual) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO')

        const fotosAtuais = await avaliacaoDAO.listarFotos(request.idAluno, Number(request.params.id))
        const urlsAntigas = [...fotosAtuais.map((item) => item.url_foto), atual.audio_url].filter(Boolean)

        const humor = dados.humor_selecionado === undefined ? null : await avaliacaoDAO.buscarHumor(dados.humor_selecionado)
        if (dados.humor_selecionado !== undefined && !humor) return enviarResposta(response, 'DADOS_INVALIDOS')

        const impactos    = dados.impactos_dia     === undefined ? undefined : await avaliacaoDAO.resolverFatores('tbl_fator_impacto',    interpretarLista(dados.impactos_dia))
        const influencias = dados.influencias_aula === undefined ? undefined : await avaliacaoDAO.resolverFatores('tbl_fator_influencia', interpretarLista(dados.influencias_aula))

        arquivosEnviados = await armazenamentoService.enviarArquivos(request.idAluno, obterArquivos(request))

        const fotosEnviadas = arquivosEnviados.filter((item) => item.campo === 'foto_arquivo').map((item) => item.url)
        const audio         = arquivosEnviados.find((item) => item.campo === 'audio_arquivo')
        const fotos         = fotosEnviadas.length ? fotosEnviadas : undefined
        const audioUrl      = audio ? audio.url : undefined

        const alterado = await avaliacaoDAO.atualizar(request.idAluno, Number(request.params.id), {
            descricao      : dados.relato_texto,
            id_humor       : humor?.id,
            anonima        : dados.anonimo === undefined ? undefined : converterBooleanoBanco(dados.anonimo),
            nivel_estresse : dados.nivel_estresse === undefined ? undefined : (dados.nivel_estresse === '' ? null : Number(dados.nivel_estresse)),
            impactos       : impactos,
            influencias    : influencias,
            fotos          : fotos,
            audio_url      : audioUrl
        })

        if (!alterado) {
            if (arquivosEnviados.length) await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO')
        }

        const registro  = await avaliacaoDAO.buscarPorId(request.idAluno, Number(request.params.id))
        const urlsNovas = [...(fotos || fotosAtuais.map((item) => item.url_foto)), registro.audio_url].filter(Boolean)

        await armazenamentoService.removerPorUrls(
            request.idAluno,
            urlsAntigas.filter((url) => !urlsNovas.includes(url))
        )

        return enviarResposta(response, 'RECURSO_ATUALIZADO', await montarDetalhe(request.idAluno, registro))
    } catch (error) {
        if (arquivosEnviados.length) await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)

        return enviarErroInterno(response, error, 'atualizar_avaliacao_aula')
    }
}

// Função responsável por remover uma avaliação de aula e limpar suas mídias associadas no armazenamento
const remover = async (request, response) => {
    try {
        const atual = await avaliacaoDAO.buscarPorId(request.idAluno, Number(request.params.id))
        if (!atual) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO')

        const fotos = await avaliacaoDAO.listarFotos(request.idAluno, Number(request.params.id))
        const urls  = [...fotos.map((item) => item.url_foto), atual.audio_url].filter(Boolean)

        const removido = await avaliacaoDAO.remover(request.idAluno, Number(request.params.id))
        if (!removido) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO')

        await armazenamentoService.removerPorUrls(request.idAluno, urls)

        return enviarResposta(response, 'RECURSO_EXCLUIDO', {
            id_avaliacao: Number(request.params.id)
        })
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_avaliacao_aula')
    }
}

// ---| Export das Funções do Controller |---
module.exports = {
    listar,
    buscarPorId,
    criar,
    atualizar,
    remover
}