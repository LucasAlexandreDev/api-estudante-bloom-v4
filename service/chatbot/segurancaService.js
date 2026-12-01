const { classificar } = require('./moderacaoService')
const { RECURSOS, RESPOSTAS } = require('./respostasSeguras')

const responder = mensagem => {
    const categoria = classificar(mensagem)
    const alerta = ['AUTOAGRESSAO', 'AMEACA_TERCEIROS', 'VIOLENCIA', 'PERIGO'].includes(categoria)
    return {
        resposta: RESPOSTAS[categoria],
        chat_bloqueado: categoria === 'AMEACA_TERCEIROS',
        modo: categoria === 'AMEACA_TERCEIROS' ? 'BLOQUEIO' : alerta || ['SAUDE', 'LIMITES', 'PRIVACIDADE'].includes(categoria) ? 'ACOLHIMENTO_SEGURO' : 'RESPOSTA_GUIADA',
        // Ausência de correspondência não significa ausência de risco.
        nivel_risco: alerta ? 'ATENCAO' : 'NAO_AVALIADO',
        geracao_livre_bloqueada: true,
        exibir_sos: true,
        recursos_apoio: RECURSOS.map(r => ({ ...r })),
        provedor: 'LOCAL_GUIADO',
        prototipo: true
    }
}
module.exports = { responder }
