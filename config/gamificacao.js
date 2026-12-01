/*****************************************************************************
* Objective  : Arquivo responsável por gerenciar as regras de XP, recompensas e cálculo de níveis
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Constantes de Configuração de XP |---
const XP_MAXIMO_NIVEL_100 = 495000

// ---| Funções Auxiliares |---

// Função responsável por ler e validar o valor inteiro de recompensa a partir das variáveis de ambiente
const lerRecompensa = (variavel) => {
    const valor = Number(process.env[variavel] || 0)

    if (!Number.isSafeInteger(valor) || valor < 0) {
        throw new Error(`${variavel} deve ser um numero inteiro maior ou igual a zero`)
    }

    return valor
}

// ---| Dicionário de Recompensas de XP |---
const RECOMPENSAS_XP = Object.freeze({
    
    // Atividades de Estudo e Produtividade
    DIARIO_CRIADO               : lerRecompensa('XP_DIARIO_CRIADO'),
    COMPROMISSO_CONCLUIDO       : lerRecompensa('XP_COMPROMISSO_CONCLUIDO'),
    ETAPA_COMPROMISSO_CONCLUIDA : lerRecompensa('XP_ETAPA_COMPROMISSO_CONCLUIDA'),
    CICLO_POMODORO_CONCLUIDO    : lerRecompensa('XP_CICLO_POMODORO_CONCLUIDO'),
    EXERCICIO_REALIZADO         : lerRecompensa('XP_EXERCICIO_REALIZADO'),
    ANOTACAO_CRIADA             : lerRecompensa('XP_ANOTACAO_CRIADA'),

    // Personalização e Interação na Plataforma
    MUSICA_FAVORITADA           : lerRecompensa('XP_MUSICA_FAVORITADA'),
    PECA_CAPIVARA_EQUIPADA      : lerRecompensa('XP_PECA_CAPIVARA_EQUIPADA'),
    AVALIACAO_AULA              : lerRecompensa('XP_AVALIACAO_AULA'),
    EVENTO_CONFIRMADO           : lerRecompensa('XP_EVENTO_CONFIRMADO'),
    COMENTARIO_FEED             : lerRecompensa('XP_COMENTARIO_FEED')
})

// ---| Funções de Cálculo de Nível e Progresso |---

// Função responsável por calcular o XP acumulado necessário para alcançar um determinado nível
const calcularXpAcumuladoDoNivel = (nivel) => 100 * (Number(nivel) * (Number(nivel) - 1) / 2)

// Função responsável por determinar o nível atual (1 a 100) com base no XP total acumulado
const calcularNivel = (xpTotal) => {
    const xp = Math.max(0, Math.min(Number(xpTotal) || 0, XP_MAXIMO_NIVEL_100))
    return Math.max(1, Math.min(100, Math.floor((1 + Math.sqrt(1 + (8 * xp / 100))) / 2)))
}

// Função responsável por calcular os detalhes de progresso do usuário no nível atual
const calcularProgressoNivel = (xpTotal) => {
    const xp      = Math.max(0, Math.min(Number(xpTotal) || 0, XP_MAXIMO_NIVEL_100))
    const nivel   = calcularNivel(xp)
    const inicio  = calcularXpAcumuladoDoNivel(nivel)
    const proximo = nivel === 100 ? inicio : calcularXpAcumuladoDoNivel(nivel + 1)

    return {
        nivel                    : nivel,
        xp_total                 : xp,
        xp_no_nivel              : xp - inicio,
        xp_para_proximo_nivel    : nivel === 100 ? 0 : proximo - xp,
        xp_necessario_nivel      : nivel === 100 ? 0 : proximo - inicio,
        percentual_proximo_nivel : nivel === 100 ? 100 : Number((((xp - inicio) / (proximo - inicio)) * 100).toFixed(2)),
        nivel_maximo_atingido    : nivel === 100
    }
}

// ---| Export das Constantes e Funções |---
module.exports = {
    RECOMPENSAS_XP,
    XP_MAXIMO_NIVEL_100,
    calcularXpAcumuladoDoNivel,
    calcularNivel,
    calcularProgressoNivel
}