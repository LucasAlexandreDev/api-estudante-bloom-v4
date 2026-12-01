const { rateLimit } = require('express-rate-limit')
const { enviarResposta } = require('../config/configMessages')

// A barreira de estudante já foi executada pelo roteador pai.
module.exports = rateLimit({
    windowMs: 60 * 1000,
    limit: 12,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: request => `aluno:${request.idAluno}`,
    handler: (request, response) => {
        response.set('Cache-Control', 'no-store')
        return enviarResposta(response, 'LIMITE_TENTATIVAS', {}, 'Limite temporario do chatbot. O SOS permanece disponivel.')
    }
})
