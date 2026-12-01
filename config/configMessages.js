/*****************************************************************************
* Objective  : Arquivo responsável por centralizar mensagens, códigos HTTP e respostas da API
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Constantes de Configuração da API |---
const API_DESCRIPTION = 'API para gerenciar as funcionalidades estudantis no Bloom'
const API_VERSION     = '4.1.0'
const API_DEVELOPMENT = 'Equipe Bloom - SENAI'

// ---| Dicionário de Mensagens e Códigos HTTP |---
const RESPOSTAS = {
    // Respostas de Sucesso 
    API_ATIVA          : { status_code: 200, message: 'API do Estudante Bloom ativa.' },
    SUCESSO            : { status_code: 200, message: 'Requisicao realizada com sucesso.' },
    RECURSO_CRIADO     : { status_code: 201, message: 'Registro criado com sucesso.' },
    RECURSO_ATUALIZADO : { status_code: 200, message: 'Registro atualizado com sucesso.' },
    RECURSO_EXCLUIDO   : { status_code: 200, message: 'Registro excluido com sucesso.' },

    // Erros de Requisição e Payload 
    JSON_NAO_SUPORTADO : { status_code: 415, message: 'Formato nao suportado. Envie os dados em JSON.' },
    JSON_INVALIDO      : { status_code: 400, message: 'O corpo da requisicao contem JSON invalido.' },
    CORPO_MUITO_GRANDE : { status_code: 413, message: 'O corpo da requisicao excede o limite permitido.' },
    DADOS_INVALIDOS    : { status_code: 400, message: 'Os dados enviados sao invalidos.' },
    ARQUIVO_INVALIDO   : { status_code: 400, message: 'O arquivo enviado nao e permitido.' },

    // Erros de Autenticação e Autorização 
    NAO_AUTENTICADO           : { status_code: 401, message: 'A requisicao nao foi autenticada.' },
    TOKEN_AUSENTE             : { status_code: 401, message: 'Informe um token Bearer no cabecalho Authorization.' },
    TOKEN_INVALIDO            : { status_code: 401, message: 'O token de acesso e invalido ou expirou.' },
    CHAVE_INTEGRACAO_AUSENTE  : { status_code: 401, message: 'A requisicao nao enviou a chave de integracao obrigatoria.' },
    CHAVE_INTEGRACAO_INVALIDA : { status_code: 401, message: 'A chave de integracao enviada pela API Instituicao e invalida.' },
    PERFIL_NAO_AUTORIZADO     : { status_code: 403, message: 'Esta operacao esta disponivel somente para estudantes.' },
    DIARIO_AUTORIZACAO_OBRIGATORIA : { status_code: 401, message: 'Autentique-se novamente para acessar o Diario neste dispositivo.' },
    DIARIO_TOKEN_INVALIDO          : { status_code: 401, message: 'A autorizacao temporaria do Diario e invalida ou expirou.' },

    // Erros de Recursos, Rotas e Conflitos
    PERFIL_NAO_CADASTRADO  : { status_code: 404, message: 'O perfil de estudante nao foi encontrado na sessao autenticada.' },
    RECURSO_NAO_ENCONTRADO : { status_code: 404, message: 'O recurso solicitado nao foi encontrado.' },
    ROTA_NAO_ENCONTRADA    : { status_code: 404, message: 'A rota solicitada nao foi encontrada.' },
    CONFLITO               : { status_code: 409, message: 'A operacao conflita com um registro existente.' },
    LIMITE_TENTATIVAS      : { status_code: 429, message: 'Limite de requisicoes excedido. Aguarde antes de tentar novamente.' },

    // Erros Internos e Serviços Indisponíveis
    ERRO_INTERNO                       : { status_code: 500, message: 'Nao foi possivel concluir a operacao devido a um erro interno.' },
    CONFIGURACAO_AUSENTE               : { status_code: 503, message: 'A API nao possui uma configuracao obrigatoria.' },
    PERFIL_AUTENTICACAO_INDISPONIVEL   : { status_code: 503, message: 'A API de Autenticacao Bloom nao respondeu ou retornou uma sessao invalida.' },
    SERVICO_AUTENTICACAO_INDISPONIVEL  : { status_code: 503, message: 'A API de Autenticacao Bloom esta indisponivel.' },
    SERVICO_INSTITUICAO_INDISPONIVEL   : { status_code: 503, message: 'A API de Instituicao Bloom esta indisponivel ou nao possui o gateway de estudante configurado.' },
    SERVICO_MUSICA_INDISPONIVEL        : { status_code: 503, message: 'O provedor de musica nao esta configurado ou esta indisponivel.' },
    SERVICO_ARMAZENAMENTO_INDISPONIVEL : { status_code: 503, message: 'O armazenamento de arquivos nao esta configurado ou esta indisponivel.' },
    DIARIO_BIOMETRIA_INDISPONIVEL     : { status_code: 503, message: 'A protecao biometrica do Diario nao esta configurada. Verifique a chave compartilhada e as tabelas biometricas.' }
}

// ---| Funções de Formatação e Envio de Respostas |---

// Função responsável por montar o objeto padronizado de resposta da API
const criarResposta = (chave, dados = {}, mensagemPersonalizada = undefined) => {
    const configuracao = RESPOSTAS[chave] || RESPOSTAS.ERRO_INTERNO

    return {
        api_description      : API_DESCRIPTION,
        development          : API_DEVELOPMENT,
        version              : API_VERSION,
        status               : configuracao.status_code >= 200 && configuracao.status_code < 400,
        status_code          : configuracao.status_code,
        data_hora_requisicao : new Date().toISOString(),
        message              : mensagemPersonalizada || configuracao.message,
        response             : dados === undefined || dados === null ? {} : dados
    }
}

// Função responsável por enviar a resposta HTTP formatada ao cliente
const enviarResposta = (response, chave, dados = {}, mensagemPersonalizada = undefined) => {
    const resultado = criarResposta(chave, dados, mensagemPersonalizada)
    return response.status(resultado.status_code).json(resultado)
}

// Função responsável por mapear exceções internas/MySQL e enviar o erro HTTP correspondente
const enviarErroInterno = (response, error, contexto = 'operacao') => {
    const codigo = error && error.code

    if (codigo === 'ER_DUP_ENTRY')           return enviarResposta(response, 'CONFLITO')                             // 409
    if (codigo === 'PERFIL_NAO_CADASTRADO')  return enviarResposta(response, 'PERFIL_NAO_CADASTRADO')                // 404
    if (codigo === 'ARQUIVO_INVALIDO')       return enviarResposta(response, 'ARQUIVO_INVALIDO', {}, error.message)  // 400
    if (codigo === 'LIMITE_ARQUIVO')         return enviarResposta(response, 'CORPO_MUITO_GRANDE', {}, error.message) // 413
    if (codigo === 'CONFIGURACAO_AUSENTE')   return enviarResposta(response, 'SERVICO_ARMAZENAMENTO_INDISPONIVEL')   // 503

    if ([
        'ER_NO_REFERENCED_ROW_2',
        'ER_NO_REFERENCED_ROW',
        'ER_BAD_NULL_ERROR',
        'ER_DATA_TOO_LONG',
        'ER_TRUNCATED_WRONG_VALUE'
    ].includes(codigo)) {
        return enviarResposta(response, 'DADOS_INVALIDOS') // 400
    }

    if (codigo === 'ER_SIGNAL_EXCEPTION') {
        return enviarResposta(response, 'DADOS_INVALIDOS', {}, error.sqlMessage || 'A operacao nao pode ser concluida.') // 400
    }

    console.error(`[Bloom][API-Estudante][${contexto}]`, codigo || error.message || 'ERRO_NAO_CLASSIFICADO')
    return enviarResposta(response, 'ERRO_INTERNO') // 500
}

// ---| Export das Constantes e Funções |---
module.exports = {
    API_DESCRIPTION,
    API_VERSION,
    API_DEVELOPMENT,
    RESPOSTAS,
    criarResposta,
    enviarResposta,
    enviarErroInterno
}