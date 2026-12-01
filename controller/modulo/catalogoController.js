/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta dinâmica dos catálogos auxiliares do sistema
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const catalogoDAO                           = require('../../model/DAO/catalogo/catalogoDAO')
const { enviarResposta, enviarErroInterno } = require('../../config/configMessages')

// ---| Funções de Consulta de Catálogos |---

// Função fábrica responsável por listar os registros de um catálogo específico
const listar = (catalogo) => async (request, response) => {
    try {
        const registros = await catalogoDAO.listar(catalogo)

        if (!registros) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        return enviarResposta(
            response,
            'SUCESSO',
            {
                registros : registros,
                total     : registros.length
            }
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, `listar_catalogo_${catalogo}`) // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar
}