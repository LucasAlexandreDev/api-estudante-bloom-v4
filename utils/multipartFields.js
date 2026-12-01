/*****************************************************************************
 * Objective  : Arquivo responsável por normalizar campos vindos de requisições multipart/form-data e converter tipos para persistência no banco de dados do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Funções de Normalização de Dados Multipart |---

// Função responsável por interpretar e converter strings JSON em arrays válidos quando aplicável
const interpretarArray = (valor) => {
    if (Array.isArray(valor)) return valor
    if (typeof valor !== 'string') return valor

    try {
        const resultado = JSON.parse(valor)
        return Array.isArray(resultado) ? resultado : valor
    } catch (error) {
        return valor
    }
}

// Função responsável por normalizar campos de listas e valores nulos textuais enviados via multipart/form-data
const normalizarCamposMultipart = (dados = {}) => {
    const resultado = { ...dados }

    for (const campo of ['fotos', 'fatores_impacto']) {
        if (resultado[campo] !== undefined) {
            resultado[campo] = interpretarArray(resultado[campo])
        }
    }

    if (resultado.audio_url      === 'null' || resultado.audio_url      === '') resultado.audio_url      = null
    if (resultado.url_foto_capa  === 'null' || resultado.url_foto_capa  === '') resultado.url_foto_capa  = null
    if (resultado.foto_de_perfil === 'null' || resultado.foto_de_perfil === '') resultado.foto_de_perfil = null
    if (resultado.url_banner     === 'null' || resultado.url_banner     === '') resultado.url_banner     = null

    return resultado
}

// ---| Funções de Conversão de Tipos para o Banco de Dados |---

// Função responsável por converter valores booleanos ou numéricos para o padrão binário (1 ou 0) do banco
const converterBooleanoBanco = (valor) => (
    valor === true || valor === 1 || valor === '1' ? 1 : 0
)

// ---| Export das Funções |---
module.exports = {
    interpretarArray,
    normalizarCamposMultipart,
    converterBooleanoBanco
}