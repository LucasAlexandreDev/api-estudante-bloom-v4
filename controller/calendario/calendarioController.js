/*****************************************************************************
* Objective  : Arquivo responsável pela validação, tratamento e manipulação de dados para o CRUD de Compromissos e Etapas
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const compromissoDAO                                              = require('../../model/DAO/calendario/compromissoDAO')
const gamificacaoService                                          = require('../../service/gamificacao/gamificacaoService')
const armazenamentoService                                        = require('../../service/armazenamento/armazenamentoService')
const { enviarResposta, enviarErroInterno }                       = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos, converterBooleans }   = require('../../utils/controllerHelpers')

// ---| Constantes de Configuração |---

// Campos aceitos no corpo da requisição (nomes alternativos são normalizados antes de acessar o banco)
const CAMPOS_COMPROMISSO = [
    'titulo',
    'data_e_hora',
    'data e hora',
    'data_hora',
    'data',
    'descricao',
    'expectativa',
    'id_humor_antes',
    'humor'
]

// ---| Funções Auxiliares |---

// Função responsável por extrair o arquivo de ícone enviado pelo estudante
const obterArquivoIcone = (request) => {
    return request.files?.icone?.[0] || request.file || null
}

// Função responsável por verificar se um identificador é um número inteiro positivo
const idValido = (valor) => {
    const id = Number(valor)
    return Number.isInteger(id) && id > 0
}

// Função responsável por normalizar e validar uma data/hora para o formato aceito pelo MySQL
const normalizarDataHora = (valor) => {
    if (typeof valor !== 'string') return null

    const data = valor.trim()

    // Aceita YYYY-MM-DD HH:mm, YYYY-MM-DD HH:mm:ss e formato ISO
    const resultado = data.match(
        /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/
    )

    if (!resultado) return null

    const ano     = Number(resultado[1])
    const mes     = Number(resultado[2])
    const dia     = Number(resultado[3])
    const hora    = Number(resultado[4])
    const minuto  = Number(resultado[5])
    const segundo = resultado[6] ? Number(resultado[6]) : 0

    const dataVerificada = new Date(Date.UTC(
        ano,
        mes - 1,
        dia,
        hora,
        minuto,
        segundo
    ))

    // Impede datas inexistentes, como 31 de fevereiro ou 25 horas
    if (
        dataVerificada.getUTCFullYear() !== ano ||
        dataVerificada.getUTCMonth() + 1 !== mes ||
        dataVerificada.getUTCDate() !== dia ||
        dataVerificada.getUTCHours() !== hora ||
        dataVerificada.getUTCMinutes() !== minuto ||
        dataVerificada.getUTCSeconds() !== segundo
    ) {
        return null
    }

    const mesFormatado     = String(mes).padStart(2, '0')
    const diaFormatado     = String(dia).padStart(2, '0')
    const horaFormatada    = String(hora).padStart(2, '0')
    const minutoFormatado  = String(minuto).padStart(2, '0')
    const segundoFormatado = String(segundo).padStart(2, '0')

    return `${ano}-${mesFormatado}-${diaFormatado} ${horaFormatada}:${minutoFormatado}:${segundoFormatado}`
}

// Função responsável por normalizar os campos recebidos no cadastro ou na atualização
const normalizarDadosCompromisso = (dados) => {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        return { valido: false, dados: {} }
    }

    // Rejeita campos que não pertencem a esta operação
    const camposDesconhecidos = Object.keys(dados).filter(
        (campo) => !CAMPOS_COMPROMISSO.includes(campo)
    )

    if (camposDesconhecidos.length) {
        return { valido: false, dados: {} }
    }

    const normalizados = {}

    // Título
    if (dados.titulo !== undefined) {
        if (
            typeof dados.titulo !== 'string' ||
            !dados.titulo.trim() ||
            dados.titulo.trim().length > 100
        ) {
            return { valido: false, dados: {} }
        }

        normalizados.titulo = dados.titulo.trim()
    }

    // Data e hora (aceita os nomes alternativos usados no formulário)
    const valorData = dados.data_e_hora !== undefined
        ? dados.data_e_hora
        : dados['data e hora'] !== undefined
            ? dados['data e hora']
            : dados.data_hora !== undefined
                ? dados.data_hora
                : dados.data

    if (valorData !== undefined) {
        const dataNormalizada = normalizarDataHora(valorData)

        if (!dataNormalizada) {
            return { valido: false, dados: {} }
        }

        normalizados.data_e_hora = dataNormalizada
    }

    // Descrição e expectativa são opcionais
    for (const campo of ['descricao', 'expectativa']) {
        if (dados[campo] !== undefined) {
            if (dados[campo] !== null && typeof dados[campo] !== 'string') {
                return { valido: false, dados: {} }
            }

            normalizados[campo] = dados[campo]?.trim() || null
        }
    }

    // Humor anterior (aceita id_humor_antes ou humor)
    const valorHumor = dados.id_humor_antes !== undefined
        ? dados.id_humor_antes
        : dados.humor

    if (valorHumor !== undefined) {
        if (valorHumor === null || valorHumor === '') {
            normalizados.id_humor_antes = null
        } else {
            const idHumor = Number(valorHumor)

            if (!idValido(idHumor)) {
                return { valido: false, dados: {} }
            }

            normalizados.id_humor_antes = idHumor
        }
    }

    return {
        valido : true,
        dados  : normalizados
    }
}

// Função responsável por validar os dados obrigatórios para criação ou atualização
const validarCompromisso = (dados, criacao = false) => {
    const resultado = normalizarDadosCompromisso(dados)

    if (!resultado.valido) return resultado

    const normalizados = resultado.dados

    // Na criação, título e data são obrigatórios
    if (criacao && (!normalizados.titulo || !normalizados.data_e_hora)) {
        return { valido: false, dados: {} }
    }

    return {
        valido : true,
        dados  : normalizados
    }
}

// Função responsável por formatar e limpar campos internos de uma etapa
const formatarEtapa = (etapa) => removerCampos(
    converterBooleans(etapa, ['concluida']),
    ['id_aluno', 'id_compromisso']
)

// Função responsável por formatar e limpar campos internos de um compromisso
const formatarCompromisso = (item) => {
    const compromisso = removerCampos(
        item,
        ['id_aluno', 'id_humor_antes', 'id_humor_depois']
    )

    return {
        ...compromisso,
        total_etapas      : Number(compromisso.total_etapas || 0),
        etapas_concluidas : Number(compromisso.etapas_concluidas || 0)
    }
}

// Função responsável por remover um arquivo enviado quando a operação no banco falha
const limparArquivoEnviado = async (idAluno, arquivo) => {
    if (!arquivo?.nome_arquivo) return

    try {
        await armazenamentoService.removerArquivo(
            idAluno,
            arquivo.nome_arquivo
        )
    } catch (error) {
        console.error(
            '[Bloom][Calendario][limpar_icone]',
            error.code || error.message
        )
    }
}

// Função responsável por remover a imagem anterior sem comprometer a operação principal
const removerIconeAnterior = async (idAluno, url) => {
    if (!url) return

    try {
        await armazenamentoService.removerPorUrls(idAluno, [url])
    } catch (error) {
        console.error(
            '[Bloom][Calendario][remover_icone_anterior]',
            error.code || error.message
        )
    }
}

// Função responsável por retornar um compromisso acompanhado de suas etapas formatadas
const compComEtapas = async (idAluno, compromisso) => {
    if (!compromisso) return null

    const etapas = await compromissoDAO.listarEtapas(
        idAluno,
        compromisso.id_compromisso
    )

    return {
        ...formatarCompromisso(compromisso),
        etapas: etapas.map(formatarEtapa)
    }
}

// ---| Funções do CRUD de Compromissos |---

// Função responsável por listar os compromissos do estudante
const listar = async (request, response) => {
    try {
        const lista = await compromissoDAO.listar(
            request.idAluno,
            request.query.inicio,
            request.query.fim
        )

        const compromissos = await Promise.all(
            lista.map((item) => compComEtapas(request.idAluno, item))
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                compromissos,
                total: compromissos.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_compromissos') // 500
    }
}

// Função responsável por buscar um compromisso específico pelo ID
const buscarPorId = async (request, response) => {
    try {
        const id = Number(request.params.id)

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                compromisso: await compComEtapas(request.idAluno, item)
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'buscar_compromisso') // 500
    }
}

// Função responsável por criar um novo compromisso e realizar upload opcional de ícone
const criar = async (request, response) => {
    let arquivoEnviado = null
    let registroCriado = false

    try {
        const resultado = validarCompromisso(request.body || {}, true)

        if (!resultado.valido) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const dados        = resultado.dados
        const arquivoIcone = obterArquivoIcone(request)

        let iconeUrl = null

        // Envia a imagem somente quando o estudante anexar um arquivo
        if (arquivoIcone) {
            arquivoEnviado = await armazenamentoService.enviarArquivo(
                request.idAluno,
                arquivoIcone
            )

            iconeUrl = arquivoEnviado.url
        }

        const id = await compromissoDAO.criar({
            titulo          : dados.titulo,
            data_e_hora     : dados.data_e_hora,
            descricao       : dados.descricao || null,
            expectativa     : dados.expectativa || null,
            experiencia     : null,
            concluido_em    : null,
            id_aluno        : request.idAluno,
            icone_url       : iconeUrl,
            id_humor_antes  : dados.id_humor_antes ?? null,
            id_humor_depois : null
        })

        registroCriado = true

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            throw new Error('Compromisso criado, mas não encontrado na consulta.')
        }

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                compromisso: await compComEtapas(request.idAluno, item)
            })
        ) // 201
    } catch (error) {
        // Remove o arquivo caso o cadastro no banco não tenha sido concluído
        if (!registroCriado) {
            await limparArquivoEnviado(request.idAluno, arquivoEnviado)
        }

        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(
                response,
                'SERVICO_ARMAZENAMENTO_INDISPONIVEL'
            ) // 503
        }

        if (error.code === 'ARQUIVO_INVALIDO') {
            return enviarResposta(response, 'ARQUIVO_INVALIDO') // 400
        }

        return enviarErroInterno(response, error, 'criar_compromisso') // 500
    }
}

// Função responsável por atualizar os dados de um compromisso e substituir seu ícone
const atualizar = async (request, response) => {
    let arquivoEnviado       = null
    let atualizacaoConcluida = false

    try {
        const id           = Number(request.params.id)
        const arquivoIcone = obterArquivoIcone(request)

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const resultado = validarCompromisso(request.body || {})

        if (
            !resultado.valido ||
            (!Object.keys(resultado.dados).length && !arquivoIcone)
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const dadosAtualizados = { ...resultado.dados }

        // Substitui a imagem somente quando um novo arquivo for enviado
        if (arquivoIcone) {
            arquivoEnviado = await armazenamentoService.enviarArquivo(
                request.idAluno,
                arquivoIcone
            )

            dadosAtualizados.icone_url = arquivoEnviado.url
        }

        await compromissoDAO.atualizar(
            request.idAluno,
            id,
            dadosAtualizados
        )

        atualizacaoConcluida = true

        // Remove a imagem anterior somente depois de salvar a nova URL
        if (arquivoEnviado) {
            await removerIconeAnterior(
                request.idAluno,
                item.icone_url
            )
        }

        const atualizado = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                compromisso: await compComEtapas(request.idAluno, atualizado)
            })
        ) // 200
    } catch (error) {
        if (!atualizacaoConcluida) {
            await limparArquivoEnviado(request.idAluno, arquivoEnviado)
        }

        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(
                response,
                'SERVICO_ARMAZENAMENTO_INDISPONIVEL'
            ) // 503
        }

        if (error.code === 'ARQUIVO_INVALIDO') {
            return enviarResposta(response, 'ARQUIVO_INVALIDO') // 400
        }

        return enviarErroInterno(response, error, 'atualizar_compromisso') // 500
    }
}

// Função responsável por remover um compromisso e limpar sua imagem associada
const remover = async (request, response) => {
    try {
        const id = Number(request.params.id)

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const removidos = await compromissoDAO.remover(
            request.idAluno,
            id
        )

        if (!removidos) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        // Remove a imagem associada ao compromisso, se existir
        await removerIconeAnterior(
            request.idAluno,
            item.icone_url
        )

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, {
                id_compromisso: id
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_compromisso') // 500
    }
}

// Função responsável por concluir um compromisso e registrar a pontuação na gamificação
const concluir = async (request, response) => {
    try {
        const id    = Number(request.params.id)
        const dados = request.body || {}

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const camposPermitidos = ['experiencia', 'id_humor_depois']

        if (
            Object.keys(dados).some(
                (campo) => !camposPermitidos.includes(campo)
            )
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        if (
            dados.experiencia !== undefined &&
            dados.experiencia !== null &&
            typeof dados.experiencia !== 'string'
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        let humorDepois = null

        if (
            dados.id_humor_depois !== undefined &&
            dados.id_humor_depois !== null &&
            dados.id_humor_depois !== ''
        ) {
            humorDepois = Number(dados.id_humor_depois)

            if (!idValido(humorDepois)) {
                return enviarResposta(response, 'DADOS_INVALIDOS') // 400
            }
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        // Evita concluir novamente e conceder experiência em duplicidade
        if (!item.concluido_em) {
            await compromissoDAO.concluir(
                id,
                request.idAluno,
                dados.experiencia || null,
                humorDepois
            )

            await gamificacaoService.registrarAcao(
                request.idAluno,
                'COMPROMISSO_CONCLUIDO',
                `COMPROMISSO:${id}`
            )
        }

        const atualizado = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                compromisso: await compComEtapas(request.idAluno, atualizado)
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'concluir_compromisso') // 500
    }
}

// ---| Funções do CRUD de Etapas do Compromisso |---

// Função responsável por listar as etapas vinculadas a um compromisso
const listarEtapas = async (request, response) => {
    try {
        const id = Number(request.params.id)

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const etapas = (
            await compromissoDAO.listarEtapas(
                request.idAluno,
                item.id_compromisso
            )
        ).map(formatarEtapa)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                etapas,
                total: etapas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_etapas_compromisso') // 500
    }
}

// Função responsável por criar uma nova etapa para um compromisso existente
const criarEtapa = async (request, response) => {
    try {
        const id = Number(request.params.id)

        if (!idValido(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const idEtapa = await compromissoDAO.criarEtapa(
            item.id_compromisso
        )

        const etapa = {
            id_etapa       : idEtapa,
            concluida      : false,
            data_conclusao : null
        }

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                id_compromisso: item.id_compromisso,
                etapa
            })
        ) // 201
    } catch (error) {
        return enviarErroInterno(response, error, 'criar_etapa_compromisso') // 500
    }
}

// Função responsável por atualizar o estado de conclusão de uma etapa e pontuar XP
const atualizarEtapa = async (request, response) => {
    try {
        const id      = Number(request.params.id)
        const idEtapa = Number(request.params.idEtapa)
        const dados   = request.body || {}

        if (!idValido(id) || !idValido(idEtapa)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        if (
            Object.keys(dados).length !== 1 ||
            !Object.prototype.hasOwnProperty.call(dados, 'concluida')
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const valor = dados.concluida

        if (![true, false, 0, 1, 'true', 'false', '0', '1'].includes(valor)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const etapas = await compromissoDAO.listarEtapas(
            request.idAluno,
            item.id_compromisso
        )

        const etapa = etapas.find(
            (registro) => Number(registro.id_etapa) === idEtapa
        )

        if (!etapa) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const concluida = Number(
            valor === true || valor === 1 || valor === 'true' || valor === '1'
        )

        const jaEstavaConcluida = Boolean(
            etapa.concluida === true ||
            etapa.concluida === 1 ||
            etapa.concluida === '1'
        )

        await compromissoDAO.atualizarEtapa(
            idEtapa,
            request.idAluno,
            concluida
        )

        // Concede experiência somente quando a etapa passa de pendente para concluída
        if (concluida && !jaEstavaConcluida) {
            await gamificacaoService.registrarAcao(
                request.idAluno,
                'ETAPA_COMPROMISSO_CONCLUIDA',
                `ETAPA_COMPROMISSO:${idEtapa}`
            )
        }

        const etapasAtualizadas = (
            await compromissoDAO.listarEtapas(
                request.idAluno,
                item.id_compromisso
            )
        ).map(formatarEtapa)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                etapas: etapasAtualizadas
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'atualizar_etapa_compromisso') // 500
    }
}

// Função responsável por remover uma etapa de um compromisso
const removerEtapa = async (request, response) => {
    try {
        const id      = Number(request.params.id)
        const idEtapa = Number(request.params.idEtapa)

        if (!idValido(id) || !idValido(idEtapa)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const item = await compromissoDAO.buscarPorId(
            request.idAluno,
            id
        )

        if (!item) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const removidos = await compromissoDAO.removerEtapa(
            idEtapa,
            item.id_compromisso
        )

        if (!removidos) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, {
                id_etapa       : idEtapa,
                id_compromisso : item.id_compromisso
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_etapa_compromisso') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    criar,
    atualizar,
    remover,
    concluir,
    listarEtapas,
    criarEtapa,
    atualizarEtapa,
    removerEtapa
}