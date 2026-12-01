const { enviarResposta } = require('../../config/configMessages')
const chatbot = require('../../service/chatbot/chatbotService')
const enviarMensagem = async (request, response) => {
    response.set('Cache-Control', 'no-store')
    if (!Number.isSafeInteger(request.idAluno) || request.idAluno <= 0) return enviarResposta(response,'NAO_AUTENTICADO')
    try {
        const resultado = await chatbot.enviarMensagem(request.body,{idAluno:request.idAluno})
        return enviarResposta(response,'SUCESSO',resultado)
    } catch (error) {
        if (error.code==='CHATBOT_DESABILITADO') return enviarResposta(response,'CONFIGURACAO_AUSENTE',{},'Chatbot de demonstracao indisponivel.')
        if (error.code==='NAO_AUTENTICADO') return enviarResposta(response,'NAO_AUTENTICADO')
        if (error.code==='DADOS_INVALIDOS') return enviarResposta(response,'DADOS_INVALIDOS',{},'Mensagem ou contexto invalido.')
        if (error.code==='GEMINI_CONFIGURACAO' || error.code==='GEMINI_INDISPONIVEL') return enviarResposta(response,'CONFIGURACAO_AUSENTE',{},'Gemini indisponivel. Verifique modelo, chave e quota no servidor.')
        return enviarResposta(response,'ERRO_INTERNO')
    }
}
module.exports = {enviarMensagem}
