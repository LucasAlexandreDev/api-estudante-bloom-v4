/*****************************************************************************
 * Objective  : Encaminhar pagamentos de eventos à API de Instituição Bloom V4
 * Development: Equipe Bloom - SENAI
 * Version    : 4.1.0
 * Observacao : O Mercado Pago e acessado exclusivamente pela API de Instituicao.
*****************************************************************************/

const instituicaoService = require('./instituicaoService')

// Função responsável por validar IDs recebidos antes de montar a rota institucional
const validarIdentificador = (valor, campo) => {
    const identificador = Number(valor)

    if (!Number.isSafeInteger(identificador) || identificador <= 0) {
        const error = new Error(`${campo} deve ser um numero inteiro positivo.`)
        error.code = 'DADOS_INVALIDOS'
        throw error
    }

    return identificador
}

// Função responsável por manter a chamada do estudante aberta além do timeout do Mercado Pago (15s)
const obterTimeoutPagamento = () => {
    const configurado = Number(process.env.INSTITUICAO_API_TIMEOUT_MS || 25000)

    // A integração externa pode consumir até 15 segundos; 20 segundos e o mínimo seguro para o gateway.
    return Number.isFinite(configurado) && configurado >= 20000 ? configurado : 25000
}

// Função responsável por criar o pagamento sem receber dados bancários ou credenciais do aplicativo
const criarPagamentoEvento = async (idAluno, idEvento, chaveIdempotencia) => {
    const evento = validarIdentificador(idEvento, 'idEvento')
    const chave = String(chaveIdempotencia || '').trim()

    if (!chave || chave.length > 120 || !/^[A-Za-z0-9._:-]+$/.test(chave)) {
        const error = new Error('Envie um Idempotency-Key válido, com até 120 caracteres.')
        error.code = 'DADOS_INVALIDOS'
        throw error
    }

    return instituicaoService.requisitar(`/eventos/${evento}/pagamentos`, {
        metodo: 'POST',
        idAluno,
        idempotencyKey: chave,
        timeoutMs: obterTimeoutPagamento()
    })
}

// Função responsável por consultar um pagamento pertencente ao estudante autenticado
const obterPagamentoEvento = async (idAluno, idEvento, idPagamento) => {
    const evento = validarIdentificador(idEvento, 'idEvento')
    const pagamento = validarIdentificador(idPagamento, 'idPagamento')

    return instituicaoService.requisitar(`/eventos/${evento}/pagamentos/${pagamento}`, {
        metodo: 'GET',
        idAluno,
        timeoutMs: obterTimeoutPagamento()
    })
}

module.exports = {
    criarPagamentoEvento,
    obterPagamentoEvento
}
