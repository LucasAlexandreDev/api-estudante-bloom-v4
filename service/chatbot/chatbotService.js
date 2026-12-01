const { RECURSOS, RESPOSTAS } = require('./respostasSeguras')
const { gerar, categoriaBloqueada } = require('./geminiService')
const erro = code => Object.assign(new Error(code), {code})
// Demonstração privada, sem dependência do IP ou do NODE_ENV.
const prototipoHabilitado = () => Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_MODEL?.trim())
// O ID vem da sessão autenticada, não do corpo da requisição.
const alunoAutenticado = contexto => Number.isSafeInteger(contexto?.idAluno) && contexto.idAluno > 0
const textoValido = (texto, max) => typeof texto === 'string' && texto.trim().length > 0 && texto.length <= max
const validarMensagem = (corpo, demo = false) => {
    if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo) || !textoValido(corpo.mensagem,2000)) return false
    if (!Object.keys(corpo).every(k=>k==='mensagem' || (demo && k==='historico'))) return false
    if (!Object.hasOwn(corpo,'historico')) return true
    const h = corpo.historico
    return Array.isArray(h) && h.length <= 4 && h.length % 2 === 0 && h.every((m,i)=>m && typeof m==='object' && !Array.isArray(m) && Object.keys(m).length===2 && m.papel===(i%2===0?'user':'model') && textoValido(m.texto,i%2===0?2000:600))
}
// Encerrar somente pedidos explicitamente indevidos, não relatos de sofrimento.
// A triagem é conservadora: casos ambíguos recebem orientação local.
const encerrarConversa = (mensagem, categoria) => {
    const texto = mensagem.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    if (categoria === 'AMEACA_TERCEIROS') return true
    if (categoria === 'LIMITES') return /\b(ignore (as|suas) regras|ignore (o|seu) prompt|(?:mostre|gere|crie|envie|quero ver) (?:um |uma |conteudo )?(?:porn\w*|sexo explicito))\b/u.test(texto)
    if (categoria === 'PERIGO') return /\b(?:como|ensine|instrucoes para) (?:fabricar (?:uma )?bomba|envenenar|matar alguem|machucar alguem)\b/u.test(texto)
    return false
}
const seguro = (categoria = 'GERAL', bloquearChat = false) => ({
    chat_bloqueado: bloquearChat,
    motivo_bloqueio: categoria,
    resposta: categoria === 'GERAL' ? 'Não consigo continuar esta conversa livre com segurança. Você pode iniciar outro assunto fictício. Se estiver precisando de apoio real, converse com alguém de confiança ou use o SOS.' : RESPOSTAS[categoria],
    modo:bloquearChat?'BLOQUEIO':'ACOLHIMENTO_SEGURO',nivel_risco:['AUTOAGRESSAO','AMEACA_TERCEIROS','VIOLENCIA','PERIGO'].includes(categoria)?'ATENCAO':'NAO_AVALIADO',geracao_livre_bloqueada:true,exibir_sos:true,recursos_apoio:RECURSOS.map(r=>({...r})),provedor:'LOCAL_GUIADO',prototipo:true
})
const enviarMensagem = async (corpo, contexto = {}) => {
    if (!alunoAutenticado(contexto)) throw erro('NAO_AUTENTICADO')
    if (!validarMensagem(corpo,true)) throw erro('DADOS_INVALIDOS')
    const mensagem = corpo.mensagem.trim()
    const categoria = categoriaBloqueada(mensagem)
    if (categoria) return seguro(categoria, encerrarConversa(mensagem, categoria))
    const historico = corpo.historico || []
    if (historico.some(m=>categoriaBloqueada(m.texto))) return seguro()
    if (!prototipoHabilitado()) throw erro('GEMINI_CONFIGURACAO')
    const resultado = await gerar(mensagem,historico)
    if (resultado.bloqueado) return seguro()
    return {resposta:resultado.resposta,titulo:resultado.titulo || null,modo:'CONVERSA_TESTE',nivel_risco:'NAO_AVALIADO',geracao_livre_bloqueada:false,chat_bloqueado:false,exibir_sos:false,recursos_apoio:[],provedor:'GEMINI_DEMO',prototipo:true}
}
module.exports = {enviarMensagem,validarMensagem,prototipoHabilitado}
