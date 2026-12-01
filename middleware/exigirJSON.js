/*****************************************************************************
 * Objective  : Arquivo responsável por exigir o cabeçalho Content-Type application/json em requisições de escrita
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const { enviarResposta } = require('../config/configMessages')

// ---| Middleware de Validação de Formato JSON |---

// Função middleware responsável por verificar se requisições POST, PUT e PATCH utilizam application/json
const exigirJSON = (request, response, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(request.method) && !request.is('application/json')) {
        return enviarResposta(response, 'JSON_NAO_SUPORTADO') // 415
    }

    return next()
}

// ---| Export das Funções |---
module.exports = exigirJSON