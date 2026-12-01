/*****************************************************************************
* Objective  : Arquivo responsável pelo upload e download de arquivos dos estudantes
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const armazenamentoService       = require('../../service/armazenamento/armazenamentoService')
const instituicaoController      = require('../integracao/instituicaoController')
const { enviarResposta }         = require('../../config/configMessages')
const { montarRespostaAluno }    = require('../../utils/controllerHelpers')

// ---| Funções de Armazenamento |---

// Função responsável por receber o arquivo enviado pelo estudante e encaminhá-lo ao serviço de armazenamento
const enviar = async (request, response) => {
    try {
        if (!request.file) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie um arquivo no campo file.') // 400
        }

        const arquivo = await armazenamentoService.enviarArquivo(request.idAluno, request.file)

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, { arquivo })
        ) // 201
    } catch (error) {
        if (error.code === 'CONFIGURACAO_AUSENTE') return enviarResposta(response, 'SERVICO_ARMAZENAMENTO_INDISPONIVEL') // 503
        if (error.code === 'ARQUIVO_INVALIDO')     return enviarResposta(response, 'ARQUIVO_INVALIDO')                   // 400

        console.error('[Bloom][API-Estudante][upload]', error.code || error.message)
        return enviarResposta(response, 'SERVICO_ARMAZENAMENTO_INDISPONIVEL') // 503
    }
}

// Função responsável por localizar e transmitir o arquivo solicitado pelo estudante
const baixar = async (request, response) => {
    const nome = String(request.params.nomeArquivo || '')

    // Arquivos institucionais são recuperados pelo gateway, nunca pelo container do estudante
    if (nome.startsWith('inst_')) {
        return instituicaoController.obterArquivoInstitucionalEstudante(request, response)
    }

    try {
        // Valida a posse do arquivo pelo ID do aluno e bloqueia tentativas de path traversal
        if (
            !nome.startsWith(`${request.idAluno}_`) ||
            nome.includes('..') ||
            nome.includes('/') ||
            nome.includes('\\')
        ) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const { blob, propriedades } = await armazenamentoService.obterArquivo(nome)

        // Configura os cabeçalhos HTTP de resposta e realiza o stream do arquivo
        response.setHeader('Content-Type', propriedades.contentType || 'application/octet-stream')
        response.setHeader('Content-Length', propriedades.contentLength)
        response.setHeader('Cache-Control', 'private, max-age=300')

        const download = await blob.download()
        download.readableStreamBody.pipe(response)
    } catch (error) {
        if (error.statusCode === 404) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        return enviarResposta(response, 'SERVICO_ARMAZENAMENTO_INDISPONIVEL')                   // 503
    }
}

// ---| Export das Funções |---
module.exports = {
    enviar,
    baixar
}