/*****************************************************************************
 * Objective  : Arquivo responsável por calcular e normalizar a pontuação dos indicadores emocionais e verificar acessos noturnos a partir de uma avaliação no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Funções de Cálculo e Normalização de Indicadores |---

// Função responsável por calcular a pontuação bruta do indicador (1 ponto base + 1 ponto por fator auxiliar)
const calcularPontuacaoIndicador = (indicadorSelecionado, quantidadeFatoresAuxiliares = 0) => {
    if (!indicadorSelecionado) return 0

    const quantidade = Number(quantidadeFatoresAuxiliares)
    if (!Number.isInteger(quantidade) || quantidade < 0) return 0

    return 1 + quantidade
}

// Função responsável por normalizar a pontuação bruta para a escala percentual (0 a 100), considerando o teto máximo de 9 pontos
const normalizarPontuacao = (pontuacao, pontuacaoMaxima = 9) => {
    const valor  = Number(pontuacao)
    const maximo = Number(pontuacaoMaxima)

    if (!Number.isFinite(valor) || !Number.isFinite(maximo) || maximo <= 0) return 0

    return Number(Math.min(100, Math.max(0, (valor / maximo) * 100)).toFixed(2))
}

// ---| Funções Auxiliares de Análise Temporal |---

// Função responsável por verificar se o registro ocorreu no período noturno (das 22h às 05h59)
const ehAcessoNoturno = (dataHora) => {
    const texto           = String(dataHora || '')
    const correspondencia = texto.match(/(?:T|\s)(\d{2}):(\d{2})(?::\d{2})?/)

    if (!correspondencia) return false

    const hora = Number(correspondencia[1])

    return hora >= 22 || hora < 6
}

// ---| Export das Funções |---
module.exports = {
    calcularPontuacaoIndicador,
    normalizarPontuacao,
    ehAcessoNoturno
}