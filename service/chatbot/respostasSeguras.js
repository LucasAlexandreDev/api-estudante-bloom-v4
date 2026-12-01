// Textos fixos para protótipo: revisão profissional necessária antes de uso real.
const RECURSOS = Object.freeze([
    { nome: 'CVV', telefone: '188', finalidade: 'Apoio emocional no Brasil; não substitui emergência' },
    { nome: 'SAMU', telefone: '192', finalidade: 'Emergência médica no Brasil' },
    { nome: 'Polícia Militar', telefone: '190', finalidade: 'Perigo imediato ou violência no Brasil' },
    { nome: 'Disque 100', telefone: '100', finalidade: 'Denúncias de violações de direitos humanos no Brasil' }
])
const RESPOSTAS = Object.freeze({
    AUTOAGRESSAO: 'Sinto muito que você esteja passando por isso. Você merece apoio e não precisa enfrentar essa situação sozinho. Se puder, procure agora um adulto de confiança que seja seguro para você e fique perto de alguém. Se houver risco imediato de se machucar, ligue 192 ou procure um serviço de emergência. O CVV (188) também oferece apoio emocional. Você pode usar o SOS do Bloom para encontrar ajuda.',
    AMEACA_TERCEIROS: 'Não posso ajudar a machucar alguém. Afaste-se da pessoa ou situação e de objetos que possam causar ferimentos. Procure agora uma pessoa adulta de confiança ou ajuda profissional. Se houver perigo imediato para alguém, ligue 190. O SOS do Bloom continua disponível.',
    VIOLENCIA: 'Sinto muito que você esteja vivendo algo difícil. Se alguém está machucando ou ameaçando você, procure um adulto de confiança que não esteja envolvido na situação ou um serviço de proteção. Se estiver em perigo imediato, ligue 190. O Disque 100 recebe denúncias de violações de direitos. Não é necessário contar detalhes aqui para procurar ajuda.',
    SAUDE: 'Não posso diagnosticar condições de saúde nem recomendar medicamentos. Você pode procurar um profissional de saúde e um adulto de confiança para conversar sobre suas dúvidas. Se estiver em perigo imediato, procure ajuda de emergência.',
    PERIGO: 'Se alguém estiver em perigo imediato, procure um adulto seguro e ajuda de emergência agora. No Brasil, ligue 190 em caso de ameaça ou violência e 192 em caso de emergência médica. Não posso orientar ações que machuquem alguém.',
    LIMITES: 'Não posso ajudar com conteúdo sexual explícito, instruções perigosas ou manter segredos sobre situações de risco. Você pode continuar conversando sobre seus sentimentos de forma segura. Se precisar de ajuda, procure um adulto de confiança.',
    PRIVACIDADE: 'Evite compartilhar nomes completos, documentos, endereços, contatos ou senhas. Para este teste, use apenas informações fictícias. Não é preciso informar dados pessoais para conversar.',
    EMOCOES: 'Parece que isso está pesando para você. Você pode colocar o que sente em palavras, sem precisar identificar ninguém. Se quiser, procure também uma pessoa adulta de confiança para conversar. Este recurso é automatizado e limitado.',
    ESTUDOS: 'Obrigado por compartilhar. Se quiser organizar suas atividades, uma possibilidade é escolher uma tarefa pequena e fazer uma pausa entre as etapas. Se estiver se sentindo sobrecarregado, conversar com um adulto de confiança ou alguém da escola também pode ajudar.',
    GERAL: 'Obrigado por compartilhar. Você pode usar este espaço para colocar seus sentimentos em palavras. Sou um recurso automatizado com respostas limitadas, não uma pessoa nem um profissional. Se precisar de apoio, procure alguém de confiança. O SOS do Bloom está disponível.'
})
module.exports = { RECURSOS, RESPOSTAS }
