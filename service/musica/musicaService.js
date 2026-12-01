
/*****************************************************************************
 * Objective  : Arquivo responsável por integrar a API de músicas do Bloom
 *              com o catálogo Jamendo
 * Development: Lucas Alexandre da Silva
 * Version    : 3.1
 *****************************************************************************/

// ---| Constantes de Paginação e Categorias do Catálogo Jamendo |---

const LIMITE_PADRAO = 200
const LIMITE_MAXIMO = 200

// Configurações da busca alternativa
const LIMITE_BUSCA_ALTERNATIVA = 200
const MAX_PAGINAS_ALTERNATIVAS = 5

const CATEGORIAS_JAMENDO = Object.freeze({
    estudar: [
        'lofi',
        'lo-fi',
        'instrumental',
        'ambient',
        'classical',
        'lounge',
        'chillout',
        'chill',
        'acoustic',
        'study'
    ],

    dormir: [
        'relaxation',
        'relax',
        'ambient',
        'meditation',
        'newage',
        'new age',
        'piano',
        'sleep',
        'calm'
    ],

    energizar: [
        'pop',
        'electronic',
        'dance',
        'rock',
        'hiphop',
        'hip hop',
        'funk',
        'upbeat'
    ]
})

// ---| Funções Auxiliares de Erro, Formatação e Configuração |---

// ---| Cache temporário do catálogo musical |---

const CACHE_MUSICAS = new Map()

const CACHE_MUSICAS_TTL = 30 * 60 * 1000

const CACHE_MUSICAS_MAXIMO = 5000

const salvarMusicaCache = (faixa, modoUso) => {

    if (!faixa?.id || !licencaPermitida(faixa, modoUso)) {
        return
    }

    const id = String(faixa.id)

    CACHE_MUSICAS.delete(id)

    CACHE_MUSICAS.set(id, {
        faixa,
        expiraEm: Date.now() + CACHE_MUSICAS_TTL
    })

    while (CACHE_MUSICAS.size > CACHE_MUSICAS_MAXIMO) {

        const primeiraChave = CACHE_MUSICAS.keys().next().value

        CACHE_MUSICAS.delete(primeiraChave)
    }
}

const buscarMusicaCache = (idJamendo, modoUso) => {

    const id = String(idJamendo)

    const registro = CACHE_MUSICAS.get(id)

    if (!registro) {
        return null
    }

    if (
        registro.expiraEm <= Date.now()
        || !licencaPermitida(registro.faixa, modoUso)
    ) {

        CACHE_MUSICAS.delete(id)

        return null
    }

    return registro.faixa
}

const criarErroServico = (
    mensagem,
    codigo = 'SERVICO_EXTERNO_INDISPONIVEL'
) => {
    const error = new Error(mensagem)

    error.code = codigo

    return error
}

const normalizarTexto = (valor) => String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

const interpretarBooleano = (valor) => (
    valor === true
    || valor === 1
    || valor === '1'
    || String(valor).toLowerCase() === 'true'
)

const obterConfiguracao = () => {
    const base = String(
        process.env.MUSIC_API_BASE_URL
        || 'https://api.jamendo.com/v3.0/'
    ).trim()

    const caminho = String(
        process.env.MUSIC_API_SEARCH_PATH || 'tracks/'
    ).trim()

    const clientId = String(
        process.env.MUSIC_API_TOKEN || ''
    ).trim()

    const modoUso = String(
        process.env.MUSIC_USAGE_MODE || 'non_commercial'
    ).trim().toLowerCase()

    if (!clientId) {
        throw criarErroServico(
            'Configure MUSIC_API_TOKEN no .env',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    if (!['non_commercial', 'commercial'].includes(modoUso)) {
        throw criarErroServico(
            'MUSIC_USAGE_MODE deve ser non_commercial ou commercial',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    const baseNormalizada = base.endsWith('/')
        ? base
        : `${base}/`

    const caminhoNormalizado = caminho.replace(/^\/+/, '')

    const timeout = Number(
        process.env.MUSIC_API_TIMEOUT_MS || 8000
    )

    if (!Number.isFinite(timeout) || timeout < 1) {
        throw criarErroServico(
            'MUSIC_API_TIMEOUT_MS deve ser um numero maior que zero',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    let url

    try {
        url = new URL(
            caminhoNormalizado,
            baseNormalizada
        )
    } catch (error) {
        throw criarErroServico(
            'URL da API Jamendo invalida',
            'CONFIGURACAO_MUSICA_INVALIDA'
        )
    }

    return {
        url,
        clientId,
        modoUso,
        timeout
    }
}

const obterTagsCategoria = (categoria) => {
    const chave = normalizarTexto(categoria)

    return Object.prototype.hasOwnProperty.call(
        CATEGORIAS_JAMENDO,
        chave
    )
        ? CATEGORIAS_JAMENDO[chave]
        : null
}

// ---| Comunicação HTTP com a Jamendo |---

// Utiliza somente os parâmetros essenciais.
// Remove type, order, audioformat e imagesize obrigatórios,
// evitando filtros desnecessários no catálogo.

const montarParametros = (
    url,
    clientId,
    parametros = {}
) => {
    url.searchParams.set('client_id', clientId)
    url.searchParams.set('format', 'json')

    url.searchParams.set(
        'limit',
        String(parametros.limit ?? LIMITE_PADRAO)
    )

    url.searchParams.set(
        'offset',
        String(parametros.offset ?? 0)
    )

    url.searchParams.set('include', 'licenses')

    for (const [chave, valor] of Object.entries(parametros)) {

        if (['limit', 'offset'].includes(chave)) {
            continue
        }

        if (
            valor !== undefined
            && valor !== null
            && valor !== ''
        ) {
            url.searchParams.set(chave, String(valor))
        }
    }

    return url
}

const consultarJamendo = async (
    parametros,
    sinalExterno = null
) => {
    const configuracao = obterConfiguracao()

    const url = montarParametros(
        new URL(configuracao.url.toString()),
        configuracao.clientId,
        parametros
    )

    let resposta

    const controller = new AbortController()

    const cancelar = () => controller.abort()

    if (sinalExterno?.aborted) {
        cancelar()
    } else {
        sinalExterno?.addEventListener(
            'abort',
            cancelar,
            { once: true }
        )
    }

    const temporizador = setTimeout(
        cancelar,
        configuracao.timeout
    )

    try {
        resposta = await fetch(url, {
            method: 'GET',

            headers: {
                Accept: 'application/json'
            },

            signal: controller.signal
        })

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

    } catch (error) {

        if (error.code === 'SERVICO_EXTERNO_INDISPONIVEL') {
            throw error
        }

        if (
            controller.signal.aborted
            || error.name === 'AbortError'
            || error.name === 'TimeoutError'
        ) {
            throw criarErroServico(
                'Tempo limite de consulta a Jamendo excedido'
            )
        }

        throw criarErroServico(
            'Nao foi possivel conectar ao catalogo Jamendo'
        )

    } finally {
        clearTimeout(temporizador)

        sinalExterno?.removeEventListener(
            'abort',
            cancelar
        )
    }
}

// ---| Validação de Licenciamento |---

const licencaPermitida = (faixa, modoUso) => {

    if (!faixa || !faixa.audio) {
        return false
    }

    const urlLicenca = String(
        faixa.license_ccurl || ''
    ).trim()

    const licencas = faixa.licenses

    // Não assume que uma música possui licença
    // somente porque está disponível no catálogo.

    if (!urlLicenca) {
        return false
    }

    let url

    try {
        url = new URL(urlLicenca)
    } catch (error) {
        return false
    }

    if (
        !['http:', 'https:'].includes(url.protocol)
        || ![
            'creativecommons.org',
            'www.creativecommons.org'
        ].includes(url.hostname)
        || !/^\/(licenses|publicdomain\/zero)\//i.test(url.pathname)
    ) {
        return false
    }

    if (modoUso === 'commercial') {

        const restricaoNC = /\/licenses\/[^/]*nc[^/]*\//i.test(
            url.pathname
        )

        if (restricaoNC) {
            return false
        }

        if (!licencas || typeof licencas !== 'object') {
            return false
        }

        const confirmacaoSemNC = [
            false,
            0,
            '0',
            'false'
        ].includes(licencas.ccnc)

        return confirmacaoSemNC
    }

    return true
}

// ---| Funções de Normalização de Faixas e Favoritas |---

const normalizarMusica = (faixa) => {
    const idJamendo = String(faixa.id || '')

    const licencas = (
        faixa.licenses
        && typeof faixa.licenses === 'object'
    )
        ? faixa.licenses
        : null

    const licencaUrl = faixa.license_ccurl || null

    const downloadPermitido = interpretarBooleano(
        faixa.audiodownload_allowed
    )

    const urlPaginaOriginal = faixa.shareurl
        || (
            idJamendo
                ? `https://www.jamendo.com/track/${idJamendo}`
                : null
        )

    return {
        provedor: 'Jamendo',

        id_jamendo: idJamendo,

        titulo: faixa.name || '',

        artista: faixa.artist_name
            || 'Artista nao informado',

        album: faixa.album_name || null,

        capa: faixa.image
            || faixa.album_image
            || null,

        referencia_audio: faixa.audio || null,

        duracao_segundos: Number(faixa.duration) || 0,

        url_pagina_original: urlPaginaOriginal,

        licenca_url: licencaUrl,

        licencas,

        download_permitido: downloadPermitido,

        url_download: downloadPermitido
            ? (faixa.audiodownload || null)
            : null,

        creditos: {
            artista: faixa.artist_name
                || 'Artista nao informado',

            plataforma: 'Jamendo',

            url_plataforma: urlPaginaOriginal,

            licenca_url: licencaUrl
        }
    }
}

const normalizarFavorita = (musica) => {
    let licencas = musica.licencas

    if (typeof licencas === 'string') {

        try {
            licencas = JSON.parse(licencas)
        } catch (error) {
            licencas = null
        }
    }

    const artista = musica.artista
        || 'Artista nao informado'

    const pagina = musica.url_pagina_original
        || (
            musica.id_jamendo
                ? `https://www.jamendo.com/track/${musica.id_jamendo}`
                : null
        )

    return {
        provedor: 'Jamendo',

        id_musica: Number(musica.id_musica),

        id_jamendo: String(musica.id_jamendo),

        titulo: musica.titulo || '',

        artista,

        album: musica.album || null,

        capa: musica.capa || null,

        referencia_audio: musica.referencia_audio || null,

        duracao_segundos: Number(musica.duracao_segundos) || 0,

        url_pagina_original: pagina,

        licenca_url: musica.licenca_url || null,

        licencas: licencas || null,

        download_permitido: interpretarBooleano(
            musica.download_permitido
        ),

        url_download: null,

        creditos: {
            artista,

            plataforma: 'Jamendo',

            url_plataforma: pagina,

            licenca_url: musica.licenca_url || null
        },

        categoria_musica: musica.categoria_musica || null,

        favorita: true,

        origem: 'FAVORITA'
    }
}

// ---| Funções de Busca Local Alternativa |---

// Extrai metadados disponíveis nas respostas da Jamendo.

const extrairMetadadosMusicais = (faixa) => {

    const informacoes = faixa.musicinfo || {}

    const tags = informacoes.tags || {}

    const valores = [
        faixa.name,
        faixa.artist_name,
        faixa.album_name,
        faixa.artist_idstr,
        faixa.tags,
        faixa.genre,
        informacoes.vocalinstrumental,
        informacoes.speed,
        informacoes.lang,
        tags.genres,
        tags.instruments,
        tags.vartags
    ]

    const extrairValores = (valor) => {

        if (Array.isArray(valor)) {
            return valor.flatMap(extrairValores)
        }

        if (typeof valor === 'string') {
            return [valor]
        }

        return []
    }

    return normalizarTexto(
        valores.flatMap(extrairValores).join(' ')
    )
}

const correspondeAoTermo = (faixa, termo) => {

    const texto = extrairMetadadosMusicais(faixa)

    const palavras = normalizarTexto(termo)
        .split(/\s+/)
        .filter(Boolean)

    return (
        palavras.length > 0
        && palavras.every(
            (palavra) => texto.includes(palavra)
        )
    )
}

const correspondeACategoria = (faixa, categoria) => {

    const tags = obterTagsCategoria(categoria)

    if (!tags) {
        return false
    }

    // A categorização utiliza apenas informações musicais
    // disponíveis, sem classificar faixas aleatoriamente.

    const informacoes = faixa.musicinfo || {}

    const metadados = informacoes.tags || {}

    const valores = [
        informacoes.vocalinstrumental,
        metadados.genres,
        metadados.instruments,
        metadados.vartags,
        faixa.genre,
        faixa.tags
    ]

    const texto = normalizarTexto(
        valores.flat(Infinity)
            .filter((valor) => typeof valor === 'string')
            .join(' ')
    ).replace(/[^a-z0-9]+/g, ' ')

    const textoDelimitado = ` ${texto.trim()} `

    return tags.some((tag) => {

        const tagNormalizada = normalizarTexto(tag)
            .replace(/[^a-z0-9]+/g, ' ')
            .trim()

        return textoDelimitado.includes(
            ` ${tagNormalizada} `
        )
    })
}

const removerDuplicadas = (faixas) => {

    const mapa = new Map()

    for (const faixa of faixas) {

        if (!faixa || !faixa.id) {
            continue
        }

        const id = String(faixa.id)

        if (!mapa.has(id)) {
            mapa.set(id, faixa)
        }
    }

    return Array.from(mapa.values())
}

// Busca alternativa limitada a cinco páginas de 200 faixas.
// Não envia search, fuzzytags, order ou type à Jamendo.

const buscarCatalogoAlternativo = async ({
    termo,
    categoria,
    offset,
    limite,
    modoUso,
    sinal
}) => {

    let deslocamento = offset

    let paginasConsultadas = 0

    let quantidadeBruta = 0

    let totalCatalogo = null

    let temMais = true

    const encontradas = []

    while (
        paginasConsultadas < MAX_PAGINAS_ALTERNATIVAS
        && encontradas.length < limite
        && temMais
    ) {

        const dados = await consultarJamendo({
            limit: LIMITE_BUSCA_ALTERNATIVA,

            offset: deslocamento,

            include: 'licenses musicinfo'
        }, sinal)

        const faixasBrutas = dados.results

        paginasConsultadas += 1

        const totalInformado = Number(
            dados.headers.results_fullcount
        )

        if (
            dados.headers.results_fullcount != null
            && Number.isFinite(totalInformado)
            && totalInformado >= 0
        ) {
            totalCatalogo = totalInformado
        }

        if (faixasBrutas.length === 0) {
            temMais = false
            break
        }

        let consumidas = 0

        for (const faixa of faixasBrutas) {

            consumidas += 1

            if (!licencaPermitida(faixa, modoUso)) {
                continue
            }

            const corresponde = termo
                ? correspondeAoTermo(faixa, termo)
                : correspondeACategoria(faixa, categoria)

            if (corresponde) {

                const existente = encontradas.some(
                    (musica) => (
                        String(musica.id) === String(faixa.id)
                    )
                )

                if (!existente) {
                    encontradas.push(faixa)
                }
            }

            if (encontradas.length >= limite) {
                break
            }
        }

        quantidadeBruta += consumidas

        deslocamento += consumidas

        const paginaConsumidaParcialmente = (
            consumidas < faixasBrutas.length
        )

        const possuiProximaPagina = Boolean(
            dados.headers.next
        )

        temMais = (
            paginaConsumidaParcialmente
            || (
                totalCatalogo !== null
                    ? deslocamento < totalCatalogo
                    : (
                        possuiProximaPagina
                        || faixasBrutas.length
                        === LIMITE_BUSCA_ALTERNATIVA
                    )
            )
        )
    }

    return {
        faixas: removerDuplicadas(encontradas),

        quantidadeBruta,

        // Na ausência de fullcount, representa o catálogo
        // bruto conhecido até o momento, não um total exato.

        totalCatalogo: totalCatalogo ?? deslocamento,

        proximoOffset: deslocamento,

        temMais
    }
}

// ---| Funções de Paginação |---

const calcularPaginacao = (
    dados,
    offset,
    limite
) => {

    const quantidadeBruta = dados.results.length

    const totalInformado = Number(
        dados.headers.results_fullcount
    )

    const possuiTotal = (
        dados.headers.results_fullcount != null
        && Number.isFinite(totalInformado)
        && totalInformado >= 0
    )

    const proximoOffset = offset + quantidadeBruta

    const temMais = (
        quantidadeBruta > 0
        && (
            possuiTotal
                ? proximoOffset < totalInformado
                : (
                    Boolean(dados.headers.next)
                    || quantidadeBruta >= limite
                )
        )
    )

    return {
        quantidadeBruta,

        totalCatalogo: possuiTotal
            ? totalInformado
            : proximoOffset,

        proximoOffset,

        temMais
    }
}

// ---| Funções Principais de Busca |---

const buscarMusicas = async (entrada) => {

    const parametrosBusca = typeof entrada === 'string'
        ? { termo: entrada }
        : (entrada || {})

    const termo = String(
        parametrosBusca.termo || ''
    ).trim()

    const categoria = String(
        parametrosBusca.categoria || ''
    ).trim()

    const limite = Number(
        parametrosBusca.limite ?? LIMITE_PADRAO
    )

    const offset = Number(
        parametrosBusca.offset ?? 0
    )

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
        limit: limite,
        offset
    }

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

    // Limita o tempo total da operação, incluindo
    // as requisições alternativas.

    const controller = new AbortController()

    const temporizador = setTimeout(
        () => controller.abort(),
        configuracao.timeout * 2
    )

    try {

        const dados = await consultarJamendo(
            parametros,
            controller.signal
        )

        let faixasBrutas = dados.results

        let paginacao = calcularPaginacao(
            dados,
            offset,
            limite
        )

        // Quando a pesquisa externa retorna zero desde
        // a primeira página, verifica se o catálogo básico
        // ainda possui faixas disponíveis.
        //
        // Para páginas posteriores, verifica também a página
        // inicial antes de mudar a estratégia de pesquisa.

        let utilizarAlternativa = false

        if (faixasBrutas.length === 0) {

            if (offset === 0) {

                utilizarAlternativa = true

            } else {

                const primeiraPagina = await consultarJamendo({
                    ...parametros,
                    offset: 0
                }, controller.signal)

                utilizarAlternativa = (
                    primeiraPagina.results.length === 0
                )
            }
        }

        if (utilizarAlternativa) {

            const alternativa = await buscarCatalogoAlternativo({
                termo,

                categoria,

                offset,

                limite,

                modoUso: configuracao.modoUso,

                sinal: controller.signal
            })

            faixasBrutas = alternativa.faixas

            paginacao = {
                quantidadeBruta: alternativa.quantidadeBruta,

                totalCatalogo: alternativa.totalCatalogo,

                proximoOffset: alternativa.proximoOffset,

                temMais: alternativa.temMais
            }
        }

        const faixas = removerDuplicadas(faixasBrutas)
            .filter(
                (faixa) => licencaPermitida(
                    faixa,
                    configuracao.modoUso
                )
            )
            .slice(0, limite)
            .map((faixa) => {

                salvarMusicaCache(
                    faixa,
                    configuracao.modoUso
                )

                return normalizarMusica(faixa)
            })

        return {
            provedor: 'Jamendo',

            modo_uso: configuracao.modoUso,

            criterio_licenca: configuracao.modoUso === 'commercial'

                ? 'Faixas com licenca Creative Commons sem restricao nao comercial (NC)'

                : 'Faixas com audio e licenca Creative Commons identificada para uso nao comercial',

            pagina: {
                limite,

                offset,

                proximo_offset: paginacao.temMais
                    ? paginacao.proximoOffset
                    : null,

                tem_mais: paginacao.temMais
            },

            total_catalogo_na_pagina:
                paginacao.quantidadeBruta,

            total_catalogo_encontrado:
                paginacao.totalCatalogo,

            faixas
        }

    } finally {

        clearTimeout(temporizador)
    }
}

// ---| Mesclagem de Catálogo e Favoritas |---

const combinarCatalogoEFavoritas = (
    faixasCatalogo,
    favoritasBanco
) => {

    const mapa = new Map()

    for (const faixa of faixasCatalogo) {

        const faixaFormatada = { ...faixa }

        delete faixaFormatada.id_categoria_musica

        mapa.set(String(faixa.id_jamendo), {
            ...faixaFormatada,

            id_musica: null,

            categoria_musica: faixa.categoria_musica ?? null,

            favorita: false,

            origem: 'CATALOGO'
        })
    }

    let favoritasAdicionadas = 0

    for (const registro of favoritasBanco) {

        const favorita = normalizarFavorita(registro)

        const existente = mapa.get(
            favorita.id_jamendo
        )

        if (existente) {

            mapa.set(favorita.id_jamendo, {
                ...existente,

                id_musica: favorita.id_musica,

                categoria_musica: favorita.categoria_musica,

                favorita: true,

                origem: 'CATALOGO_E_FAVORITA'
            })

        } else {

            mapa.set(
                favorita.id_jamendo,
                favorita
            )

            favoritasAdicionadas += 1
        }
    }

    return {
        faixas: Array.from(mapa.values()),

        favoritas_adicionadas: favoritasAdicionadas
    }
}

// ---| Busca de Música por ID |---


// ---| Busca de Música por ID |---

const buscarMusicaPorId = async (idJamendo) => {

    const id = String(idJamendo || '').trim()

    if (!id) {
        return null
    }

    const configuracao = obterConfiguracao()

    // Consulta o cache de faixas previamente
    // obtidas e validadas pela APIAluno.

    const faixaCache = buscarMusicaCache(
        id,
        configuracao.modoUso
    )

    if (faixaCache) {
        return normalizarMusica(faixaCache)
    }

    // Caso a faixa não esteja no cache,
    // consulta diretamente a Jamendo.

    const dados = await consultarJamendo({
        id,
        limit: 1,
        include: 'licenses'
    })

    const faixaEncontrada = dados.results.find(
        (faixa) => String(faixa.id) === id
    )

    if (!faixaEncontrada) {
        return null
    }

    if (
        !licencaPermitida(
            faixaEncontrada,
            configuracao.modoUso
        )
    ) {
        return null
    }

    // Armazena a faixa validada para
    // futuras consultas.

    salvarMusicaCache(
        faixaEncontrada,
        configuracao.modoUso
    )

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
