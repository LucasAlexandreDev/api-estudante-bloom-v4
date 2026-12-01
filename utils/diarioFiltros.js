/*****************************************************************************
 * Objective  : Normalizar e validar filtros do diário e dos marca-páginas
 * Version    : 4.0
*****************************************************************************/

const FUSO_HORARIO = 'America/Sao_Paulo'

const CORES_MARCA_PAGINA = Object.freeze([
    'verde',
    'lavanda',
    'terra-cota',
    'lago',
    'ambar',
    'rosa'
])

const HUMORES_PERMITIDOS = Object.freeze([
    'muito_bem',
    'bem',
    'normal',
    'nao_muito_bem',
    'sobrecarregado'
])

const IDS_HUMOR_PERMITIDOS = Object.freeze({
    1: 'muito_bem',
    2: 'bem',
    3: 'normal',
    4: 'nao_muito_bem',
    6: 'sobrecarregado'
})

const criarErro = (mensagem) => Object.assign(new Error(mensagem), {
    code: 'DADOS_INVALIDOS'
})

const normalizarTexto = (valor) => String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

const normalizarCorMarcaPagina = (valor) => {
    if (valor === undefined || valor === null || valor === '') return null

    const cor = String(valor).trim().toLowerCase()
    return CORES_MARCA_PAGINA.includes(cor) ? cor : null
}

const normalizarHumor = (valor) => {
    const texto = String(valor || '').trim()
    if (/^\d+$/.test(texto)) return IDS_HUMOR_PERMITIDOS[Number(texto)] || null

    const codigo = normalizarTexto(texto)
        .replace(/[\s-]+/g, '_')
        .replace(/[^a-z0-9_]/g, '')

    return HUMORES_PERMITIDOS.includes(codigo) ? codigo : null
}

const dataISOValida = (valor) => {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
    const data = new Date(`${valor}T00:00:00.000Z`)
    return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor
}

const formatarDataLocal = (data = new Date()) => {
    const partes = new Intl.DateTimeFormat('en-CA', {
        timeZone: FUSO_HORARIO,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(data)

    const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]))
    return `${valores.year}-${valores.month}-${valores.day}`
}

const adicionarDias = (dataISO, quantidade) => {
    const data = new Date(`${dataISO}T00:00:00.000Z`)
    data.setUTCDate(data.getUTCDate() + quantidade)
    return data.toISOString().slice(0, 10)
}

const obterPeriodoRapido = (periodo, agora = new Date()) => {
    const hoje = formatarDataLocal(agora)

    if (periodo === 'hoje') {
        return { inicio: hoje, fim: hoje }
    }

    if (periodo === 'esta_semana') {
        const diaSemana = new Date(`${hoje}T00:00:00.000Z`).getUTCDay()
        const deslocamentoSegunda = diaSemana === 0 ? -6 : 1 - diaSemana
        const inicio = adicionarDias(hoje, deslocamentoSegunda)
        return { inicio, fim: adicionarDias(inicio, 6) }
    }

    if (periodo === 'este_mes') {
        const [ano, mes] = hoje.split('-').map(Number)
        const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
        return {
            inicio: `${ano}-${String(mes).padStart(2, '0')}-01`,
            fim: `${ano}-${String(mes).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`
        }
    }

    throw criarErro('O período rápido informado não é válido.')
}


const converterDataLocalParaUTC = (dataISO, fimDoDia = false) => {
    const [ano, mes, dia] = dataISO.split('-').map(Number)
    const referencia = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0))
    const partes = new Intl.DateTimeFormat('en-GB', {
        timeZone: FUSO_HORARIO,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(referencia)
    const valores = Object.fromEntries(partes.map((parte) => [parte.type, Number(parte.value)]))
    const horarioLocalRepresentadoComoUTC = Date.UTC(
        valores.year, valores.month - 1, valores.day,
        valores.hour, valores.minute, valores.second
    )
    const deslocamentoMs = horarioLocalRepresentadoComoUTC - referencia.getTime()
    const horarioLocalAlvo = Date.UTC(
        ano, mes - 1, dia,
        fimDoDia ? 23 : 0,
        fimDoDia ? 59 : 0,
        fimDoDia ? 59 : 0,
        fimDoDia ? 999 : 0
    )
    const utc = new Date(horarioLocalAlvo - deslocamentoMs)
    return utc.toISOString().slice(0, 19).replace('T', ' ')
}

const normalizarBooleanoFiltro = (valor, campo) => {
    if (valor === undefined || valor === null || valor === '') return undefined
    if (valor === true || valor === 'true' || valor === '1' || valor === 1) return true
    if (valor === false || valor === 'false' || valor === '0' || valor === 0) return false
    throw criarErro(`O filtro ${campo} deve ser true ou false.`)
}

const normalizarFiltrosDiario = (query = {}, agora = new Date()) => {
    const buscaBruta = query.busca ?? query.palavra_chave
    const busca = buscaBruta === undefined || buscaBruta === null ? undefined : String(buscaBruta).trim()

    if (busca && busca.length > 120) throw criarErro('A busca deve possuir no máximo 120 caracteres.')

    const periodo = query.periodo ? normalizarTexto(query.periodo).replace(/[\s-]+/g, '_') : null
    const inicioBruto = query.data_inicio ?? query.inicio
    const fimBruto = query.data_fim ?? query.fim

    let intervalo
    if (periodo) {
        if (inicioBruto || fimBruto) throw criarErro('Não combine o período rápido com datas personalizadas.')
        intervalo = obterPeriodoRapido(periodo, agora)
    } else if (inicioBruto || fimBruto) {
        if (!inicioBruto || !fimBruto) throw criarErro('Informe a data inicial e a data final do período.')
        if (!dataISOValida(String(inicioBruto)) || !dataISOValida(String(fimBruto))) {
            throw criarErro('As datas devem seguir o formato YYYY-MM-DD e ser válidas.')
        }
        intervalo = { inicio: String(inicioBruto), fim: String(fimBruto) }
        if (intervalo.inicio > intervalo.fim) throw criarErro('A data inicial não pode ser posterior à data final.')
    }

    const idInstituicaoBruto = query.id_instituicao
    let idInstituicao
    if (idInstituicaoBruto !== undefined && idInstituicaoBruto !== null && idInstituicaoBruto !== '') {
        idInstituicao = Number(idInstituicaoBruto)
        if (!Number.isSafeInteger(idInstituicao) || idInstituicao <= 0) {
            throw criarErro('O identificador da instituição é inválido.')
        }
    }

    const humoresBrutos = query.humor ?? query.humores
    let humores
    if (humoresBrutos !== undefined && humoresBrutos !== null && humoresBrutos !== '') {
        const lista = Array.isArray(humoresBrutos)
            ? humoresBrutos
            : String(humoresBrutos).split(',')
        humores = [...new Set(lista.map(normalizarHumor))]
        if (!humores.length || humores.some((humor) => !humor)) {
            throw criarErro(`Os humores permitidos são: ${HUMORES_PERMITIDOS.join(', ')}.`)
        }
    }

    return {
        busca: busca || undefined,
        inicio: intervalo?.inicio,
        fim: intervalo?.fim,
        id_instituicao: idInstituicao,
        humores,
        marcados: normalizarBooleanoFiltro(query.marcados, 'marcados') === true
    }
}

const normalizarFiltrosMarcaPagina = (query = {}) => {
    const nomeBruto = query.nome_marca_pagina ?? query.nome
    const corBruta = query.cor_marca_pagina ?? query.cor
    const nome = nomeBruto === undefined || nomeBruto === null ? undefined : String(nomeBruto).trim()

    if (nome !== undefined && (!nome || nome.length > 80)) {
        throw criarErro('O nome do marca-página deve possuir entre 1 e 80 caracteres.')
    }

    if (nome && (corBruta === undefined || corBruta === null || corBruta === '')) {
        throw criarErro('Para localizar um marca-página pelo nome, informe também a cor.')
    }

    const cor = corBruta === undefined || corBruta === null || corBruta === ''
        ? undefined
        : normalizarCorMarcaPagina(corBruta)

    if (corBruta !== undefined && corBruta !== null && corBruta !== '' && !cor) {
        throw criarErro(`A cor deve ser uma destas opções: ${CORES_MARCA_PAGINA.join(', ')}.`)
    }

    return { nome_marca_pagina: nome, cor_marca_pagina: cor }
}

module.exports = {
    FUSO_HORARIO,
    CORES_MARCA_PAGINA,
    HUMORES_PERMITIDOS,
    IDS_HUMOR_PERMITIDOS,
    criarErro,
    normalizarTexto,
    normalizarCorMarcaPagina,
    normalizarHumor,
    dataISOValida,
    formatarDataLocal,
    adicionarDias,
    obterPeriodoRapido,
    converterDataLocalParaUTC,
    normalizarFiltrosDiario,
    normalizarFiltrosMarcaPagina
}
