// Execute na raiz da APIAluno: node --env-file=.env scripts/listarModelosGemini.js
async function listar() {
    if (process.env.NODE_ENV !== 'development' || process.env.CHATBOT_GEMINI_DEMO_ADULTO !== 'true') throw new Error('Disponível apenas no modo de demonstração adulta local.')
    const chave = String(process.env.GEMINI_API_KEY || '').trim()
    if (!chave) throw new Error('Configure GEMINI_API_KEY.')
    let token = '', paginas = 0
    do {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100'+(token?'&pageToken='+encodeURIComponent(token):''),{headers:{'x-goog-api-key':chave},redirect:'error',signal:AbortSignal.timeout(12000)})
        if (!r.ok) throw new Error('Falha na listagem: HTTP '+r.status)
        const dados = await r.json()
        for(const m of dados.models || []) if(m.supportedGenerationMethods?.includes('generateContent')) console.log(m.name)
        token = dados.nextPageToken || ''
    } while(token && ++paginas < 10)
    if(token) console.log('Listagem parcial.')
}
listar().catch(e=>{console.error(e.message);process.exitCode=1})
