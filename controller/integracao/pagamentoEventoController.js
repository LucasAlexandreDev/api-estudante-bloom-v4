/*****************************************************************************
 * Objective  : Controlar o gateway de pagamentos Pix dos eventos do Bloom
 * Development: Equipe Bloom - SENAI
 * Version    : 4.1.0
 * Observacao : As cobrancas e os reembolsos sao processados pela API de Instituicao.
*****************************************************************************/

const pagamentoEventoService = require('../../service/integracao/pagamentoEventoService')
const { enviarResposta } = require('../../config/configMessages')

// Função responsável por repassar a resposta original da API de Instituição sem alterar seu envelope
const responderGateway = (response, resultado, contexto) => {
    if (resultado.status >= 400) {
        console.warn('[Bloom][Estudante->Instituicao][PAGAMENTO_EVENTO]', {
            contexto,
            status: resultado.status,
            codigo: resultado.body?.codigo || resultado.body?.error?.code || null,
            mensagem: resultado.body?.message || null
        })
    }

    return response.status(resultado.status).json(resultado.body)
}

// Função responsável por converter falhas de comunicação sem expor segredos ou detalhes internos
const responderErro = (response, error, contexto) => {
    if (error.code === 'DADOS_INVALIDOS') {
        return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.message)
    }

    if (error.code === 'CONFIGURACAO_AUSENTE') {
        return enviarResposta(response, 'CONFIGURACAO_AUSENTE')
    }

    console.error('[Bloom][Estudante->Instituicao][PAGAMENTO_EVENTO]', {
        contexto,
        codigo: error.code || null,
        mensagem: error.message || null
    })

    return enviarResposta(response, 'SERVICO_INSTITUICAO_INDISPONIVEL')
}

// Função responsável por iniciar uma cobrança Pix usando a identidade autenticada e uma chave idempotente
const criarPagamentoEvento = async (request, response) => {
    try {
        const resultado = await pagamentoEventoService.criarPagamentoEvento(
            request.idAluno,
            request.params.id,
            request.headers['idempotency-key']
        )

        return responderGateway(response, resultado, 'criar_pagamento_evento')
    } catch (error) {
        return responderErro(response, error, 'criar_pagamento_evento')
    }
}

// Função responsável por consultar o status e os dados Pix de um pagamento do próprio estudante
const obterPagamentoEvento = async (request, response) => {
    try {
        const resultado = await pagamentoEventoService.obterPagamentoEvento(
            request.idAluno,
            request.params.id,
            request.params.idPagamento
        )

        return responderGateway(response, resultado, 'obter_pagamento_evento')
    } catch (error) {
        return responderErro(response, error, 'obter_pagamento_evento')
    }
}

module.exports = {
    criarPagamentoEvento,
    obterPagamentoEvento
}
