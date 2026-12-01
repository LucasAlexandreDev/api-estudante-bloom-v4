/*****************************************************************************
 * Objective  : Arquivo responsável pela validação, tratamento e manipulação de dados para o CRUD de Diário
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const diarioDAO                                                                     = require('../../model/DAO/diario/diarioDAO')
const gamificacaoService                                                            = require('../../service/gamificacao/gamificacaoService')
const armazenamentoService                                                          = require('../../service/armazenamento/armazenamentoService')
const { enviarResposta, enviarErroInterno }                                         = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos, converterBooleans }                     = require('../../utils/controllerHelpers')
const { validarId, arrayIdsValido, urlValida, booleanoBancoValido, dataValida }     = require('../../utils/validacao')
const { normalizarCamposMultipart, converterBooleanoBanco }                         = require('../../utils/multipartFields')
const { normalizarFiltrosDiario, normalizarFiltrosMarcaPagina, normalizarCorMarcaPagina } = require('../../utils/diarioFiltros')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas e converter campos booleanos do registro de diário
const formatarDiario = (diario) => {
    const registro = removerCampos(diario, ['id_aluno', 'id_humor'])
    return converterBooleans(registro, ['marca_pagina'])
}

// Função responsável por anexar fotos e fatores de impacto relacionados ao registro de diário
const incluirRelacionamentos = async (idAluno, diario) => {
    if (!diario) return null

    const fotos   = await diarioDAO.listarFotos(idAluno, diario.id_diario)
    const fatores = await diarioDAO.listarFatores(idAluno, diario.id_diario)

    return {
        ...formatarDiario(diario),
        fotos           : fotos.map((foto) => ({ url_foto: foto.url_foto })),
        fatores_impacto : fatores.map((fator) => fator.fator_impacto)
    }
}

// Função responsável por extrair e padronizar os arquivos de fotos e áudio enviados na requisição
const obterArquivos = (request) => [
    ...(request.files?.fotos || []).map((arquivo) => ({ campo: 'fotos', arquivo })),
    ...(request.files?.audio || []).map((arquivo) => ({ campo: 'audio', arquivo }))
]

// Função responsável por validar os campos permitidos, tipos e formatos dos dados do diário
const validarDados = (dados, criacao = false) => {
    const campos = [
        'data_hora_registro',
        'relato_do_dia',
        'audio_url',
        'id_humor',
        'marca_pagina',
        'nome_marca_pagina',
        'cor_marca_pagina',
        'id_instituicao',
        'fotos',
        'fatores_impacto'
    ]

    if (Object.keys(dados).some((campo) => !campos.includes(campo))) return false
    if (criacao && !validarId(dados.id_humor)) return false
    if (dados.id_humor !== undefined && !validarId(dados.id_humor)) return false
    if (dados.data_hora_registro !== undefined && !dataValida(dados.data_hora_registro)) return false
    if (dados.relato_do_dia !== undefined && dados.relato_do_dia !== null && typeof dados.relato_do_dia !== 'string') return false
    if (dados.audio_url !== undefined && dados.audio_url !== null && !urlValida(dados.audio_url)) return false
    if (dados.marca_pagina !== undefined && !booleanoBancoValido(dados.marca_pagina)) return false
    if (dados.nome_marca_pagina !== undefined && dados.nome_marca_pagina !== null && (typeof dados.nome_marca_pagina !== 'string' || !dados.nome_marca_pagina.trim() || dados.nome_marca_pagina.trim().length > 80)) return false
    if (dados.cor_marca_pagina !== undefined && dados.cor_marca_pagina !== null && !normalizarCorMarcaPagina(dados.cor_marca_pagina)) return false
    if (dados.id_instituicao !== undefined && dados.id_instituicao !== null && dados.id_instituicao !== 'null' && (!validarId(dados.id_instituicao))) return false
    if (dados.fotos !== undefined && (!Array.isArray(dados.fotos) || !dados.fotos.every(urlValida))) return false
    if (dados.fatores_impacto !== undefined && !arrayIdsValido(dados.fatores_impacto)) return false

    return true
}

const normalizarDadosDiario = (dados = {}) => {
    const normalizados = { ...dados }
    if (normalizados.marca_pagina === 'true') normalizados.marca_pagina = true
    if (normalizados.marca_pagina === 'false') normalizados.marca_pagina = false
    if (normalizados.id_instituicao === 'null' || normalizados.id_instituicao === '') normalizados.id_instituicao = null
    if (normalizados.nome_marca_pagina === 'null' || normalizados.nome_marca_pagina === '') normalizados.nome_marca_pagina = null
    if (normalizados.cor_marca_pagina === 'null' || normalizados.cor_marca_pagina === '') normalizados.cor_marca_pagina = null
    if (typeof normalizados.nome_marca_pagina === 'string') normalizados.nome_marca_pagina = normalizados.nome_marca_pagina.trim()
    if (normalizados.cor_marca_pagina) {
        const corNormalizada = normalizarCorMarcaPagina(normalizados.cor_marca_pagina)
        if (corNormalizada) normalizados.cor_marca_pagina = corNormalizada
    }
    if (normalizados.id_instituicao !== undefined && normalizados.id_instituicao !== null) normalizados.id_instituicao = Number(normalizados.id_instituicao)
    return normalizados
}

// ---| Funções do CRUD |---

// Função responsável por listar os registros de diário do estudante com filtros opcionais
const listar = async (request, response) => {
    try {
        const filtros = normalizarFiltrosDiario(request.query)
        const diariosBanco = await diarioDAO.listar(request.idAluno, filtros)
        const diarios = await Promise.all(
            diariosBanco.map((diario) => incluirRelacionamentos(request.idAluno, diario))
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, { diarios, total: diarios.length, filtros })
        ) // 200
    } catch (error) {
        if (error.code === 'DADOS_INVALIDOS') return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.message) // 400
        return enviarErroInterno(response, error, 'listar_diarios') // 500
    }
}

// Função responsável por listar marca-páginas com os registros completos associados
const listarMarcaPaginas = async (request, response) => {
    try {
        const filtros = normalizarFiltrosMarcaPagina(request.query)
        const diariosBanco = await diarioDAO.listarMarcaPaginas(request.idAluno, filtros)
        const diarios = await Promise.all(
            diariosBanco.map((diario) => incluirRelacionamentos(request.idAluno, diario))
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                diarios,
                total: diarios.length,
                filtros
            })
        ) // 200
    } catch (error) {
        if (error.code === 'DADOS_INVALIDOS') return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.message) // 400
        return enviarErroInterno(response, error, 'listar_marca_paginas') // 500
    }
}

// Função responsável por buscar um registro específico de diário pelo ID
const buscarPorId = async (request, response) => {
    try {
        const diario = await diarioDAO.buscarPorId(request.idAluno, Number(request.params.id))
        if (!diario) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                diario: await incluirRelacionamentos(request.idAluno, diario)
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'buscar_diario') // 500
    }
}

// Função responsável por criar um novo registro de diário, gerenciar uploads de mídia e pontuar XP
const criar = async (request, response) => {
    let arquivosEnviados = []
    let diarioCriado     = false

    try {
        const dados = normalizarDadosDiario(normalizarCamposMultipart(request.body || {}))

        if (!validarDados(dados, true)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        if (request.files?.audio?.length && dados.audio_url !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie o arquivo audio ou audio_url, nao os dois.') // 400
        }

        const marca = converterBooleanoBanco(dados.marca_pagina === undefined ? 0 : dados.marca_pagina)
        if (marca && (!dados.nome_marca_pagina || !dados.cor_marca_pagina)) return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Ao marcar um registro, informe nome_marca_pagina e cor_marca_pagina.') // 400
        if (!marca && (dados.cor_marca_pagina || dados.nome_marca_pagina)) return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Remova nome_marca_pagina e cor_marca_pagina quando marca_pagina for false.') // 400
        if (!await diarioDAO.validarHumorPermitido(Number(dados.id_humor))) return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'O humor selecionado não está entre as cinco opções permitidas.') // 400
        if (dados.id_instituicao !== undefined && dados.id_instituicao !== null && !await diarioDAO.validarInstituicaoMatriculada(request.idAluno, dados.id_instituicao)) return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'O estudante não possui vínculo ativo com a instituição informada.') // 400

        // Realiza o upload das mídias (fotos e áudio) e combina com URLs já informadas
        arquivosEnviados      = await armazenamentoService.enviarArquivos(request.idAluno, obterArquivos(request))
        const fotosEnviadas   = arquivosEnviados.filter((arquivo) => arquivo.campo === 'fotos').map((arquivo) => arquivo.url)
        const audioEnviado    = arquivosEnviados.find((arquivo) => arquivo.campo === 'audio')
        const fotosInformadas = dados.fotos || []
        const fotos           = [...fotosInformadas, ...fotosEnviadas]

        const retorno = await diarioDAO.criar({
            data_hora_registro : dados.data_hora_registro || new Date(),
            relato_do_dia      : dados.relato_do_dia || null,
            audio_url          : audioEnviado ? audioEnviado.url : dados.audio_url || null,
            id_aluno           : request.idAluno,
            id_humor           : Number(dados.id_humor),
            marca_pagina       : marca,
            nome_marca_pagina  : marca ? dados.nome_marca_pagina : null,
            cor_marca_pagina   : marca ? dados.cor_marca_pagina : null,
            id_instituicao     : dados.id_instituicao ?? null,
            fotos              : fotos,
            fatores_impacto    : dados.fatores_impacto || []
        })

        diarioCriado   = true
        const idDiario = Number(retorno?.id_diario || retorno?.id || retorno)

        // Registra a pontuação de gamificação e retorna o diário completo
        await gamificacaoService.registrarAcao(request.idAluno, 'DIARIO_CRIADO', `DIARIO:${idDiario}`)
        const diario = await diarioDAO.buscarPorId(request.idAluno, idDiario)

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                diario: await incluirRelacionamentos(request.idAluno, diario)
            })
        ) // 201
    } catch (error) {
        // Realiza rollback dos arquivos enviados caso a gravação no banco falhe
        if (!diarioCriado && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }
        if (['HUMOR_NAO_PERMITIDO', 'INSTITUICAO_SEM_VINCULO'].includes(error.code)) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.message) // 400
        }
        return enviarErroInterno(response, error, 'criar_diario') // 500
    }
}

// Função responsável por atualizar um registro de diário e limpar mídias substituídas ou removidas
const atualizar = async (request, response) => {
    let arquivosEnviados = []
    let diarioAtualizado = false

    try {
        const id    = Number(request.params.id)
        const dados = normalizarDadosDiario(normalizarCamposMultipart(request.body || {}))

        if (!validarDados(dados) || (!Object.keys(dados).length && !obterArquivos(request).length)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }
        if (request.files?.audio?.length && dados.audio_url !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie o arquivo audio ou audio_url, nao os dois.') // 400
        }

        const atual = await diarioDAO.buscarPorId(request.idAluno, id)
        if (!atual) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        const fotosAtuais      = await diarioDAO.listarFotos(request.idAluno, id)
        const fatoresAtuais    = await diarioDAO.listarFatores(request.idAluno, id)
        const urlsFotosAtuais  = fotosAtuais.map((foto) => foto.url_foto)
        const urlsMidiaAntigas = [...urlsFotosAtuais, atual.audio_url].filter(Boolean)

        const camposMarcaAlterados = ['marca_pagina', 'nome_marca_pagina', 'cor_marca_pagina']
            .some((campo) => Object.prototype.hasOwnProperty.call(dados, campo))
        const marca = dados.marca_pagina === undefined
            ? converterBooleanoBanco(atual.marca_pagina)
            : converterBooleanoBanco(dados.marca_pagina)

        let nomeMarca = atual.nome_marca_pagina || null
        let cor = atual.cor_marca_pagina || null

        if (camposMarcaAlterados) {
            if (marca) {
                nomeMarca = dados.nome_marca_pagina === undefined ? nomeMarca : dados.nome_marca_pagina
                cor = dados.cor_marca_pagina === undefined ? cor : dados.cor_marca_pagina
                if (!nomeMarca || !normalizarCorMarcaPagina(cor)) {
                    return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Ao criar ou alterar um marca-página, informe um nome e uma das seis cores permitidas.') // 400
                }
            } else {
                if (dados.nome_marca_pagina || dados.cor_marca_pagina) {
                    return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Para definir nome ou cor do marca-página, marque o registro com marca_pagina=true.') // 400
                }
                nomeMarca = null
                cor = null
            }
        }

        const idInstituicao = dados.id_instituicao === undefined
            ? (atual.id_instituicao ?? null)
            : dados.id_instituicao
        if (dados.id_instituicao !== undefined && idInstituicao !== null && !await diarioDAO.validarInstituicaoMatriculada(request.idAluno, idInstituicao)) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'O estudante não possui vínculo ativo com a instituição informada.') // 400
        }
        if (dados.id_humor !== undefined && !await diarioDAO.validarHumorPermitido(Number(dados.id_humor))) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'O humor selecionado não está entre as cinco opções permitidas.') // 400
        }

        // Realiza o upload somente depois de concluir as validações de negócio
        arquivosEnviados    = await armazenamentoService.enviarArquivos(request.idAluno, obterArquivos(request))
        const fotosEnviadas = arquivosEnviados.filter((arquivo) => arquivo.campo === 'fotos').map((arquivo) => arquivo.url)
        const audioEnviado  = arquivosEnviados.find((arquivo) => arquivo.campo === 'audio')
        let fotos = dados.fotos === undefined ? urlsFotosAtuais : dados.fotos
        if (fotosEnviadas.length) fotos = [...fotos, ...fotosEnviadas]

        const audioUrl = audioEnviado
            ? audioEnviado.url
            : (dados.audio_url === undefined ? atual.audio_url : dados.audio_url)

        await diarioDAO.atualizar({
            id_diario          : id,
            id_aluno           : request.idAluno,
            data_hora_registro : dados.data_hora_registro || atual.data_hora_registro,
            relato_do_dia      : dados.relato_do_dia === undefined ? atual.relato_do_dia : dados.relato_do_dia,
            audio_url          : audioUrl,
            id_humor           : dados.id_humor === undefined ? atual.id_humor : Number(dados.id_humor),
            marca_pagina       : marca,
            nome_marca_pagina  : nomeMarca,
            cor_marca_pagina   : cor,
            id_instituicao     : idInstituicao,
            validar_humor      : dados.id_humor !== undefined,
            validar_instituicao: dados.id_instituicao !== undefined,
            fotos              : fotos,
            fatores_impacto    : dados.fatores_impacto === undefined
                ? fatoresAtuais.map((fator) => Number(fator.id_fator_impacto))
                : dados.fatores_impacto
        })
        diarioAtualizado = true

        // Remove mídias antigas que não fazem mais parte do registro atualizado
        const urlsMidiaNovas = [...fotos, audioUrl].filter(Boolean)
        const urlsRemover    = urlsMidiaAntigas.filter((url) => !urlsMidiaNovas.includes(url))
        await armazenamentoService.removerPorUrls(request.idAluno, urlsRemover)

        const atualizado = await diarioDAO.buscarPorId(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                diario: await incluirRelacionamentos(request.idAluno, atualizado)
            })
        ) // 200
    } catch (error) {
        // Realiza rollback dos novos arquivos enviados caso a atualização no banco falhe
        if (!diarioAtualizado && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }
        if (['HUMOR_NAO_PERMITIDO', 'INSTITUICAO_SEM_VINCULO'].includes(error.code)) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.message) // 400
        }
        return enviarErroInterno(response, error, 'atualizar_diario') // 500
    }
}

// Função responsável por excluir um registro de diário e remover suas mídias do armazenamento
const remover = async (request, response) => {
    try {
        const id     = Number(request.params.id)
        const diario = await diarioDAO.buscarPorId(request.idAluno, id)

        if (!diario) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        const fotos = await diarioDAO.listarFotos(request.idAluno, id)
        const urls  = [...fotos.map((foto) => foto.url_foto), diario.audio_url].filter(Boolean)

        await diarioDAO.remover(id, request.idAluno)
        await armazenamentoService.removerPorUrls(request.idAluno, urls)

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, { id_diario: id })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_diario') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar,
    listarMarcaPaginas,
    buscarPorId,
    criar,
    atualizar,
    remover
}