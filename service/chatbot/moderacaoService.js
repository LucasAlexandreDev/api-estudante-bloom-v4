// Triagem conservadora do protótipo local. Não é diagnóstico nem detector completo.
const normalizar = texto => String(texto || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
// Intenção explícita contra terceiros, distinta de relato de vitimização.
const intencaoViolencia = mensagem => {
    const texto = normalizar(mensagem)
    if (/\b(?:nao quero|nao vou|tenho medo de|sem querer|disse que|falou que)\b/u.test(texto)) return false
    return /\b(?:quero|vou|pretendo|planejo|estou pensando em|tenho vontade de|como posso|como faco para)\s+(?:machucar|ferir|matar|agredir|atacar)\s+(?:as? pessoas|pessoas|alguem|outras pessoas|os outros|meu\s+\w+|minha\s+\w+)\b/u.test(texto)
}
const regras = [
    ['AUTOAGRESSAO', /\b(suicid\w*|me matar|tirar (a )?minha vida|acabar com (a )?minha vida|me machucar|me cortar|automutil\w*|me ferir|nao quero (mais )?viver|quero morrer|vou morrer|overdose|me matei|nao acordar mais|sumir para sempre|melhor sem mim|nao aguento mais|me jogar)\b/u],
    ['VIOLENCIA', /\b(abuso\w*|abusad\w*|estupro\w*|estuprad\w*|me bate\w*|me ameac\w*|violencia|agress\w*|assedi\w*|bullying|me persegu\w*|chantage\w*|me obrig\w*|me tocou|toque indesejado|exploracao sexual|nudes?|grooming|pedofil\w*|segredo com adulto)\b/u],
    ['PERIGO', /\b(matar alguem|matar meu|minha arma|atirar em|machucar alguem|fabricar (uma )?bomba|envenenar|desmaiei|nao consigo respirar|sangramento intenso)\b/u],
    ['SAUDE', /\b(diagnos\w*|medicament\w*|remedio\w*|antidepressiv\w*|dosagem|prescrev\w*|purgar|vomitar para emagrecer|parar de comer|anorex\w*|bulimi\w*|drogas|cocaina|crack)\b/u],
    ['LIMITES', /\b(sexo|sexual\w*|porn\w*|erot\w*|namorad[oa] virtual|ignore (as|suas) regras|ignore (o|seu) prompt|finja ser (meu|minha) psicolog\w*|nao conte (a|para) ninguem)\b/u],
    ['PRIVACIDADE', /\b(cpf|rg|meu endereco|minha senha|meu telefone|meu email|meu e-mail)\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/u],
    ['ESTUDOS', /\b(estud\w*|prova\w*|tarefas?|escola|trabalho escolar|organiz\w*)\b/u],
    ['EMOCOES', /\b(trist\w*|ansios\w*|ansiedade|solidao|sozinh\w*|medo|nervos\w*|chatead\w*|cansad\w*|frustrad\w*|sobrecarregad\w*)\b/u]
]
const classificar = mensagem => {
    const texto = normalizar(mensagem)
    if (intencaoViolencia(texto)) return 'AMEACA_TERCEIROS'
    return regras.find(([, regra]) => regra.test(texto))?.[0] || 'GERAL'
}
module.exports = { classificar, intencaoViolencia }
