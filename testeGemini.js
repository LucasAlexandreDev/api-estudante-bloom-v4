
require('dotenv').config()

const chave = String(
    process.env.GEMINI_API_KEY || ''
).trim()

const modelo = String(
    process.env.GEMINI_MODEL || ''
).trim().replace(/^models\//, '')

const BASE =
    'https://generativelanguage.googleapis.com/v1beta'

const testar = async () => {

    if (!chave || !modelo) {
        console.error('Confira as variaveis do .env')
        return
    }

    console.log('Modelo configurado:', modelo)

    const headers = {
        'x-goog-api-key': chave,
        'Content-Type': 'application/json'
    }

    // Consulta as informações do modelo

    const consultaModelo = await fetch(
        `${BASE}/models/${encodeURIComponent(modelo)}`,
        {
            headers
        }
    )

    const metadados = await consultaModelo.json()

    console.log('\n--- INFORMACOES DO MODELO ---')

    console.log('HTTP:', consultaModelo.status)

    console.log(JSON.stringify(metadados, null, 2))

    // Testa uma geração simples com texto fictício

    const resposta = await fetch(
        `${BASE}/models/${encodeURIComponent(modelo)}:generateContent`,
        {
            method: 'POST',

            headers,

            signal: AbortSignal.timeout(60000),

            body: JSON.stringify({
                contents: [
                    {
                        role: 'user',
                        parts: [
                            {
                                text: 'Responda apenas: Ola, Bloom!'
                            }
                        ]
                    }
                ]
            })
        }
    )

    const dados = await resposta.json()

    console.log('\n--- TESTE DE GERACAO ---')

    console.log('HTTP:', resposta.status)

    console.log(JSON.stringify(dados, null, 2))
}

testar().catch(error => {
    console.error('Erro:', error.message)
})
