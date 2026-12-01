/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar funções utilitárias de validação de tipos, formatos, identificadores e limites de dados no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Funções de Validação de Tipos Primitivos e Identificadores |---

// Função responsável por validar se o identificador informado é um número inteiro positivo
const validarId = (valor) => (
    Number.isInteger(Number(valor)) && Number(valor) > 0
)

// Função responsável por validar se o texto não está vazio e respeita o limite máximo de caracteres
const textoValido = (valor, limite) => (
    typeof valor === 'string' && valor.trim().length > 0 && valor.trim().length <= limite
)

// Função responsável por validar se o valor corresponde a um booleano ou representação binária (0/1) aceita pelo banco
const booleanoBancoValido = (valor) => (
    valor === true || valor === false || valor === 0 || valor === 1 || valor === '0' || valor === '1'
)

// ---| Funções de Validação de Estruturas, URLs e Datas |---

// Função responsável por verificar se todas as chaves do objeto pertencem à lista de campos permitidos
const camposPermitidos = (dados, permitidos) => (
    Object.keys(dados).every((campo) => permitidos.includes(campo))
)

// Função responsável por validar se o valor é nulo ou uma URL HTTP/HTTPS válida com até 255 caracteres
const urlValida = (valor) => {
    if (valor === null) return true
    if (typeof valor !== 'string' || valor.length > 255) return false

    try {
        const url = new URL(valor)
        return ['http:', 'https:'].includes(url.protocol)
    } catch (error) {
        return false
    }
}

// Função responsável por validar se o valor é um array composto exclusivamente por IDs válidos
const arrayIdsValido = (valor) => (
    Array.isArray(valor) && valor.every(validarId)
)

// Função responsável por validar se a string informada representa uma data válida
const dataValida = (valor) => (
    typeof valor === 'string' && !Number.isNaN(new Date(valor).getTime())
)

// ---| Export das Funções |---
module.exports = {
    validarId,
    textoValido,
    booleanoBancoValido,
    camposPermitidos,
    urlValida,
    arrayIdsValido,
    dataValida
}