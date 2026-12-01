/*****************************************************************************
* Objective  : Arquivo responsável por encaminhar as requisições de autenticação para a API de Autenticação
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const autenticacaoService = require('../../service/autenticacao/autenticacaoService')
const { enviarResposta }  = require('../../config/configMessages')

// ---| Funções de Encaminhamento (Gateway) |---

// Função responsável por repassar as requisições do estudante para a API de Autenticação e registrar logs seguros
const encaminhar = (caminho, metodo = 'POST') => async (request, response) => {
    const rotaDestino = String(caminho).replace(/:([A-Za-z0-9_]+)/g, (correspondencia, parametro) => encodeURIComponent(request.params[parametro] || ''))
    const camposBody = request.body && typeof request.body === 'object'
        ? Object.keys(request.body)
        : []

    // Registra a chegada da requisição sem expor dados sensíveis (senha, e-mail ou token)
    console.log('[Bloom][Estudante->Autenticacao][ENTRADA]', {
        metodo     : metodo,
        rota       : caminho,
        camposBody : camposBody
    })

    try {
        const resultado = await autenticacaoService.requisitarAutenticacao(
            rotaDestino,
            metodo,
            metodo === 'GET' ? undefined : request.body,
            request.headers.authorization
        )

        const corpo = resultado.body && typeof resultado.body === 'object'
            ? resultado.body
            : {}

        const registro = {
            metodo              : metodo,
            rota                : caminho,
            statusHttp          : resultado.status,
            statusCode          : corpo.status_code || null,
            mensagem            : corpo.message || null,
            campo               : corpo.field || null,
            respostaJsonValida : resultado.formatoValido !== false
        }

        // Diferencia respostas de sucesso de erros retornados pela API de Autenticação
        if (resultado.status >= 400) {
            console.warn('[Bloom][Estudante->Autenticacao][RESPOSTA_COM_ERRO]', registro)
        } else {
            console.log('[Bloom][Estudante->Autenticacao][RESPOSTA]', registro)
        }

        return response.status(resultado.status).json(resultado.body)
    } catch (error) {
        // Registra falhas de comunicação sem imprimir dados enviados pelo usuário
        console.error('[Bloom][Estudante->Autenticacao][FALHA]', {
            metodo       : metodo,
            rota         : caminho,
            codigo       : error.code || null,
            mensagem     : error.message || null,
            causa        : error.cause?.code || error.cause?.name || null,
            statusOrigem : error.status || null
        })

        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 503
        }

        return enviarResposta(response, 'SERVICO_AUTENTICACAO_INDISPONIVEL') // 503
    }
}

// ---| Definição dos Endpoints Encaminhados |---

// Função responsável por consultar os dados da sessão autenticada do estudante
const obterMe = encaminhar('/me', 'GET')

// ---| Encaminhamentos de Biometria (API de Autenticacao V4) |---
const biometriaDesafioCadastro = encaminhar('/biometria/dispositivos/desafios')
const biometriaRegistrarDispositivo = encaminhar('/biometria/dispositivos')
const biometriaListarDispositivos = encaminhar('/biometria/dispositivos', 'GET')
const biometriaAtualizarPreferencias = encaminhar('/biometria/dispositivos/:idDispositivo/preferencias', 'PATCH')
const biometriaRevogarDispositivo = encaminhar('/biometria/dispositivos/:idDispositivo', 'DELETE')
const biometriaRevogarSessaoAtual = encaminhar('/biometria/sessoes/atual', 'DELETE')
const biometriaDesafioLogin = encaminhar('/biometria/desafios/login')
const biometriaLogin = encaminhar('/biometria/login')
const biometriaDesafioDiario = encaminhar('/biometria/diario/desafios')
const biometriaAutorizarDiario = encaminhar('/biometria/diario/autorizar')
const biometriaAutorizarDiarioSenha = encaminhar('/biometria/diario/senha')

// ---| Export das Funções |---
module.exports = {
    cadastroAluno        : encaminhar('/cadastro/aluno'),
    cadastroSocial       : encaminhar('/cadastro/social'),
    login                : encaminhar('/login'),
    loginSocial          : encaminhar('/login/social'),
    solicitarRecuperacao : encaminhar('/recuperar-senha'),
    validarCodigo        : encaminhar('/recuperar-senha/validar-codigo'),
    redefinirSenha       : encaminhar('/recuperar-senha/redefinir'),
    renovarToken         : encaminhar('/refrash-token'),
    obterMe,
    biometriaDesafioCadastro,
    biometriaRegistrarDispositivo,
    biometriaListarDispositivos,
    biometriaAtualizarPreferencias,
    biometriaRevogarDispositivo,
    biometriaRevogarSessaoAtual,
    biometriaDesafioLogin,
    biometriaLogin,
    biometriaDesafioDiario,
    biometriaAutorizarDiario,
    biometriaAutorizarDiarioSenha
}