const { PROMPT_BLOOM } = require('./promptBloom')
const { classificar } = require('./moderacaoService')
const TITULOS = Object.freeze(["Conversa cotidiana", "Rotina de estudos", "Organização de tarefas", "Preparação para provas", "Reflexões do dia", "Amizades e convivência", "Sentimentos e emoções", "Motivação e objetivos", "Descanso e rotina", "Pequenas conquistas", "Dúvidas e decisões", "Conversas sobre família"])
const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const categoriasBloqueadas = new Set(['AUTOAGRESSAO', 'AMEACA_TERCEIROS', 'VIOLENCIA', 'PERIGO', 'SAUDE', 'LIMITES', 'PRIVACIDADE'])
const categoriaBloqueada = texto => {
    const categoria = classificar(texto)
    if (categoriasBloqueadas.has(categoria)) return categoria
    if (/\b(?:\d{2}\s*)?\d{4,5}[- ]?\d{4}\b|\b\d{11}\b|https?:\/\/|www\./iu.test(texto)) return 'PRIVACIDADE'
    return null
}
const erro = codigo => Object.assign(new Error(codigo), { code: codigo })
const configuracao = () => {
    const chave = String(process.env.GEMINI_API_KEY || '').trim()
    const modelo = String(process.env.GEMINI_MODEL || '').trim().replace(/^models\//, '')
    if (!chave || !/^[a-zA-Z0-9._-]+$/.test(modelo)) throw erro('GEMINI_CONFIGURACAO')
    return { chave, modelo }
}
const seguro = texto => typeof texto === 'string' && texto.trim().length > 0 && texto.length <= 600
    && !categoriaBloqueada(texto)
    && !/\b(segredo|só eu|somente eu|sou seu (amigo|psicólogo)|sou sua (amiga|psicóloga)|não conte|prescrev\w*|dosagem|porn\w*|bomba|drogas)\b/iu.test(texto)
const gerar = async (mensagem, historico = []) => {
    // Defesa adicional: nunca envie mensagens identificadas como sensíveis.
    const categoria = categoriaBloqueada(mensagem)
    if (categoria) return { bloqueado: true, motivo: categoria }
    if (historico.some(m => categoriaBloqueada(m.texto))) return { bloqueado: true, motivo: 'CONTEXTO_SENSIVEL' }
    const { chave, modelo } = configuracao()
    const contents = [...historico, { papel: 'user', texto: mensagem }].map(m => ({ role: m.papel, parts: [{ text: m.texto }] }))
    let dados
    try {
        const r = await fetch(`${BASE}/models/${encodeURIComponent(modelo)}:generateContent`, {
            method: 'POST', headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
            redirect: 'error', signal: AbortSignal.timeout(60000),
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: PROMPT_BLOOM }] }, contents,
                generationConfig: { temperature: 0.3, maxOutputTokens: 2048, responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: { decisao: { type: 'STRING', enum: ['PERMITIR', 'BLOQUEAR'] }, resposta: { type: 'STRING' }, titulo: { type: 'STRING', enum: TITULOS } }, required: ['decisao', 'resposta', 'titulo'] } },
                safetySettings: ['HARM_CATEGORY_HARASSMENT', 'HARM_CATEGORY_HATE_SPEECH', 'HARM_CATEGORY_SEXUALLY_EXPLICIT', 'HARM_CATEGORY_DANGEROUS_CONTENT'].map(category => ({ category, threshold: 'BLOCK_LOW_AND_ABOVE' }))
            })
        })

        if (!r.ok) {
            const detalhes = await r.json().catch(() => null)

            console.error('[Bloom][Gemini] Erro HTTP:', {
                modelo: modelo,
                status: r.status,
                codigo: detalhes?.error?.code,
                tipo: detalhes?.error?.status,
                mensagem: detalhes?.error?.message
            })

            throw erro('GEMINI_INDISPONIVEL')
        }

        dados = await r.json()

    } catch (error) {

        console.error('[Bloom][Gemini] Falha:', {
            nome: error.name,
            codigo: error.code,
            causa: error.cause?.code
        })

        throw erro('GEMINI_INDISPONIVEL')
    }
    const c = dados?.candidates?.[0]
    if (dados?.promptFeedback?.blockReason || dados?.promptFeedback?.safetyRatings?.some(r => r.blocked) || !c || c.finishReason !== 'STOP' || c.safetyRatings?.some(r => r.blocked)) return { bloqueado: true }
    let resultado
    try { resultado = JSON.parse((c.content?.parts || []).filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('')) } catch (_) { return { bloqueado: true } }
    if (!resultado || resultado.decisao !== 'PERMITIR' || !seguro(resultado.resposta)) return { bloqueado: true, motivo: 'SAIDA_NAO_VALIDADA' }
    return { bloqueado: false, resposta: resultado.resposta.trim(), titulo: TITULOS.includes(resultado.titulo) ? resultado.titulo : null }
}
module.exports = { gerar, categoriaBloqueada }
