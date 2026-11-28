/*****************************************************************************
 * Objective  : Arquivo responsável por integrar a API de músicas do Bloom com o catálogo Jamendo
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Constantes de Paginação e Categorias do Catálogo Jamendo |---

// A Jamendo permite no máximo 200 faixas por requisição e navega por offset
const LIMITE_PADRAO = 200
const LIMITE_MAXIMO = 200

// Mapeamento das categorias do Bloom para fuzzytags reconhecidas pela busca da Jamendo
const CATEGORIAS_JAMENDO = Object.freeze({
    estudar: [
        'lofi',
        'instrumental',
        'ambient',
        'classical',
        'lounge',
        'chillout'
    ],

    dormir: [
        'relaxation',
        'ambient',
        'meditation',
        'newage',
        'piano'
    ],

    energizar: [
        'pop',
        'electronic',
        'dance',
        'rock',
        'hiphop',
        'funk'
    ]
})

// ---| Funções Auxiliares de Erro, Formatação e Configuração |---

// Função responsável por criar erros padronizados para a integração com a Jamendo
const criarErroServico = (mensagem, codigo = 'SERVICO_EXTERNO_INDISPONIVEL') => {
    const error = new Error(mensagem)
    error.code  = codigo

    return error
}

// Função responsável por remover acentos, espaços desnecessários e converter o texto para minúsculo
const normalizarTexto = (valor) => String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

// Função responsável por converter valores recebidos da Jamendo para booleano
const interpretarBooleano = (valor) => (
    valor === true
    || valor === 1
    || valor === '1'
    || String(valor).toLowerCase() === 'true'
)

// Função responsável por ler e validar as configurações de ambiente para acessar a API Jamendo
const obterConfiguracao = () => {
    const base     = process.env.MUSIC_API_BASE_URL
    const caminho  = process.env.MUSIC_API_SEARCH_PATH || 'tracks/'
    const clientId = process.env.MUSIC_API_TOKEN

    const modoUso = String(process.env.MUSIC_USAGE_MODE || 'non_commercial')
        .trim()
        .toLowerCase()

    if (!base || !clientId) {
        throw criarErroServico(
            'Configure MUSIC_API_BASE_URL e MUSIC_API_TOKEN no .env',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    if (!['non_commercial', 'commercial'].includes(modoUso)) {
        throw criarErroServico(
            'MUSIC_USAGE_MODE deve ser non_commercial ou commercial',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    const baseNormalizada    = base.endsWith('/') ? base : `${base}/`
    const caminhoNormalizado = caminho.replace(/^\/+/, '')
    const timeout            = Number(process.env.MUSIC_API_TIMEOUT_MS || 8000)

    if (!Number.isFinite(timeout) || timeout < 1) {
        throw criarErroServico(
            'MUSIC_API_TIMEOUT_MS deve ser um numero maior que zero',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    return {
        url      : new URL(caminhoNormalizado, baseNormalizada),
        clientId : clientId,
        modoUso  : modoUso,
        timeout  : timeout
    }
}

// Função responsável por localizar as tags da Jamendo correspondentes à categoria do Bloom
const obterTagsCategoria = (categoria) => {
    const chave = normalizarTexto(categoria)

    return CATEGORIAS_JAMENDO[chave] || null
}

// ---| Funções de Comunicação HTTP e Validação de Licença |---

// Função responsável por montar os parâmetros comuns e filtros específicos nas requisições da Jamendo
const montarParametros = (url, clientId, parametros = {}) => {
    url.searchParams.set('client_id',   clientId)
    url.searchParams.set('format',      'json')
    url.searchParams.set('limit',       String(parametros.limit  || LIMITE_PADRAO))
    url.searchParams.set('offset',      String(parametros.offset || 0))
    url.searchParams.set('audioformat', 'mp32')
    url.searchParams.set('imagesize',   '200')
    url.searchParams.set('include',     'licenses')
    url.searchParams.set('type',        'single albumtrack')
    url.searchParams.set('order',       'relevance')
    url.searchParams.set('fullcount',   'true')

    // Adiciona os parâmetros específicos da pesquisa ignorando limit e offset já tratados
    for (const [chave, valor] of Object.entries(parametros)) {
        if (['limit', 'offset'].includes(chave)) continue

        if (valor !== undefined && valor !== null && valor !== '') {
            url.searchParams.set(chave, String(valor))
        }
    }

    return url
}

// Função responsável por realizar a chamada HTTP e validar o envelope de resposta da Jamendo
const consultarJamendo = async (parametros) => {
    const configuracao = obterConfiguracao()

    const url = montarParametros(
        new URL(configuracao.url.toString()),
        configuracao.clientId,
        parametros
    )

    let resposta

    try {
        resposta = await fetch(url, {
            method  : 'GET',
            headers : { Accept: 'application/json' },
            signal  : AbortSignal.timeout(configuracao.timeout)
        })
    } catch (error) {
        throw criarErroServico(
            'Nao foi possivel conectar ao catalogo Jamendo'
        )
    }

    if (!resposta.ok) {
        throw criarErroServico(
            `Jamendo respondeu com HTTP ${resposta.status}`
        )
    }

    let dados

    try {
        dados = await resposta.json()
    } catch (error) {
        throw criarErroServico(
            'Jamendo retornou uma resposta JSON invalida'
        )
    }

    if (
        !dados
        || dados.headers?.status !== 'success'
        || !Array.isArray(dados.results)
    ) {
        throw criarErroServico(
            dados?.headers?.error_message
            || 'Resposta inesperada da Jamendo'
        )
    }

    return dados
}

// Função responsável por verificar se a faixa possui áudio e licença Creative Commons compatível com o modo de uso
const licencaPermitida = (faixa, modoUso) => {
    const urlLicenca = faixa.license_ccurl
    const licencas   = faixa.licenses

    // O Bloom somente apresenta faixas que possuem áudio e licença identificada
    if (!faixa.audio || !urlLicenca) {
        return false
    }

    // Para uso comercial, exige confirmação explícita de ausência de restrição não comercial (NC)
    if (modoUso === 'commercial') {
        if (!licencas || typeof licencas !== 'object') {
            return false
        }

        return (
            licencas.ccnc !== undefined
            && !interpretarBooleano(licencas.ccnc)
        )
    }

    return true
}

// ---| Funções de Normalização de Faixas e Favoritas |---

// Função responsável por converter os dados brutos da Jamendo para o formato padronizado do Bloom
const normalizarMusica = (faixa) => {
    const idJamendo         = String(faixa.id || '')
    const licencas          = faixa.licenses && typeof faixa.licenses === 'object' ? faixa.licenses : null
    const licencaUrl        = faixa.license_ccurl || null
    const downloadPermitido = interpretarBooleano(faixa.audiodownload_allowed)

    const urlPaginaOriginal = faixa.shareurl
        || (
            idJamendo
                ? `https://www.jamendo.com/track/${idJamendo}`
                : null
        )

    return {
        provedor            : 'Jamendo',
        id_jamendo          : idJamendo,
        titulo              : faixa.name || '',
        artista             : faixa.artist_name || 'Artista nao informado',
        album               : faixa.album_name || null,
        capa                : faixa.image || faixa.album_image || null,
        referencia_audio    : faixa.audio || null,
        duracao_segundos    : Number(faixa.duration) || 0,
        url_pagina_original : urlPaginaOriginal,
        licenca_url         : licencaUrl,
        licencas            : licencas,
        download_permitido  : downloadPermitido,
        url_download        : downloadPermitido ? (faixa.audiodownload || null) : null,

        creditos: {
            artista        : faixa.artist_name || 'Artista nao informado',
            plataforma     : 'Jamendo',
            url_plataforma : urlPaginaOriginal,
            licenca_url    : licencaUrl
        }
    }
}

// Função responsável por converter uma música favorita salva no banco para o formato retornado pela API
const normalizarFavorita = (musica) => {
    let licencas = musica.licencas

    if (typeof licencas === 'string') {
        try {
            licencas = JSON.parse(licencas)
        } catch (error) {
            licencas = null
        }
    }

    const artista = musica.artista || 'Artista nao informado'

    const pagina = musica.url_pagina_original
        || (
            musica.id_jamendo
                ? `https://www.jamendo.com/track/${musica.id_jamendo}`
                : null
        )

    return {
        provedor            : 'Jamendo',
        id_musica           : Number(musica.id_musica),
        id_jamendo          : String(musica.id_jamendo),
        titulo              : musica.titulo || '',
        artista             : artista,
        album               : musica.album || null,
        capa                : musica.capa || null,
        referencia_audio    : musica.referencia_audio || null,
        duracao_segundos    : Number(musica.duracao_segundos) || 0,
        url_pagina_original : pagina,
        licenca_url         : musica.licenca_url || null,
        licencas            : licencas || null,
        download_permitido  : interpretarBooleano(musica.download_permitido),
        url_download        : null,

        creditos: {
            artista        : artista,
            plataforma     : 'Jamendo',
            url_plataforma : pagina,
            licenca_url    : musica.licenca_url || null
        },

        categoria_musica : musica.categoria_musica || null,
        favorita         : true,
        origem           : 'FAVORITA'
    }
}

// ---| Funções Principais de Busca e Mesclagem de Catálogo |---

// Função responsável por buscar uma página do catálogo Jamendo por texto ou categoria com controle de paginação
const buscarMusicas = async (entrada) => {
    const parametrosBusca = typeof entrada === 'string'
        ? { termo: entrada }
        : (entrada || {})

    const termo     = String(parametrosBusca.termo     || '').trim()
    const categoria = String(parametrosBusca.categoria || '').trim()
    const limite    = Number(parametrosBusca.limite    || LIMITE_PADRAO)
    const offset    = Number(parametrosBusca.offset    || 0)

    if (!termo && !categoria) {
        throw criarErroServico(
            'Informe um termo de busca ou uma categoria de musica',
            'DADOS_INVALIDOS'
        )
    }

    if (
        !Number.isInteger(limite)
        || limite < 1
        || limite > LIMITE_MAXIMO
    ) {
        throw criarErroServico(
            `O limite deve estar entre 1 e ${LIMITE_MAXIMO}`,
            'DADOS_INVALIDOS'
        )
    }

    if (!Number.isInteger(offset) || offset < 0) {
        throw criarErroServico(
            'O offset deve ser um inteiro maior ou igual a zero',
            'DADOS_INVALIDOS'
        )
    }

    const configuracao = obterConfiguracao()

    const parametros = {
        limit  : limite,
        offset : offset
    }

    // Define busca global por texto ou combinação por fuzzytags quando filtrada por categoria
    if (termo) {
        parametros.search = termo
    } else {
        const tags = obterTagsCategoria(categoria)

        if (!tags) {
            throw criarErroServico(
                'Categoria de musica sem mapeamento Jamendo',
                'DADOS_INVALIDOS'
            )
        }

        parametros.fuzzytags = tags.join(' ')
    }

    const dados        = await consultarJamendo(parametros)
    const faixasBrutas = dados.results

    // Aplica o filtro local de licença e normaliza as faixas válidas
    const faixas = faixasBrutas
        .filter((faixa) => licencaPermitida(faixa, configuracao.modoUso))
        .map(normalizarMusica)

    // Calcula os totais de paginação considerando o deslocamento bruto retornado pela Jamendo
    const quantidadeBruta = Number(dados.headers.results_count)
    const totalInformado  = Number(dados.headers.results_fullcount)

    const totalCatalogo = Number.isFinite(totalInformado)
        ? totalInformado
        : (
            Number.isFinite(quantidadeBruta)
                ? quantidadeBruta
                : faixasBrutas.length
        )

    const proximoOffset = offset + faixasBrutas.length

    const temMais = (
        proximoOffset < totalCatalogo
        && faixasBrutas.length > 0
    )

    return {
        provedor         : 'Jamendo',
        modo_uso         : configuracao.modoUso,
        criterio_licenca : configuracao.modoUso === 'commercial'
            ? 'Faixas com licenca Creative Commons sem restricao nao comercial (NC)'
            : 'Faixas com audio e licenca Creative Commons identificada para uso nao comercial',

        pagina: {
            limite         : limite,
            offset         : offset,
            proximo_offset : temMais ? proximoOffset : null,
            tem_mais       : temMais
        },

        total_catalogo_na_pagina   : Number.isFinite(quantidadeBruta) ? quantidadeBruta : faixasBrutas.length,
        total_catalogo_encontrado  : totalCatalogo,
        faixas                     : faixas
    }
}

// Função responsável por mesclar as faixas retornadas do catálogo com as favoritas do estudante sem duplicidade
const combinarCatalogoEFavoritas = (faixasCatalogo, favoritasBanco) => {
    const mapa = new Map()

    for (const faixa of faixasCatalogo) {
        const faixaFormatada = { ...faixa }
        delete faixaFormatada.id_categoria_musica

        mapa.set(String(faixa.id_jamendo), {
            ...faixaFormatada,
            id_musica        : null,
            categoria_musica : faixa.categoria_musica ?? null,
            favorita         : false,
            origem           : 'CATALOGO'
        })
    }

    let favoritasAdicionadas = 0

    for (const registro of favoritasBanco) {
        const favorita  = normalizarFavorita(registro)
        const existente = mapa.get(favorita.id_jamendo)

        if (existente) {
            mapa.set(favorita.id_jamendo, {
                ...existente,
                id_musica        : favorita.id_musica,
                categoria_musica : favorita.categoria_musica,
                favorita         : true,
                origem           : 'CATALOGO_E_FAVORITA'
            })
        } else {
            mapa.set(favorita.id_jamendo, favorita)
            favoritasAdicionadas += 1
        }
    }

    return {
        faixas                : Array.from(mapa.values()),
        favoritas_adicionadas : favoritasAdicionadas
    }
}

// Função responsável por consultar uma faixa específica pelo ID na Jamendo antes de favoritar
const buscarMusicaPorId = async (idJamendo) => {
    const dados = await consultarJamendo({
        id    : idJamendo,
        limit : 1
    })

    const faixaEncontrada = dados.results.find(
        (faixa) => String(faixa.id) === String(idJamendo)
    )

    if (!faixaEncontrada) {
        return null
    }

    const configuracao = obterConfiguracao()

    if (!licencaPermitida(faixaEncontrada, configuracao.modoUso)) {
        return null
    }

    return normalizarMusica(faixaEncontrada)
}

// ---| Export das Funções e Constantes |---
module.exports = {
    buscarMusicas,
    buscarMusicaPorId,
    normalizarMusica,
    normalizarFavorita,
    combinarCatalogoEFavoritas,
    obterTagsCategoria,
    licencaPermitida,
    interpretarBooleano,
    LIMITE_PADRAO,
    LIMITE_MAXIMO
}