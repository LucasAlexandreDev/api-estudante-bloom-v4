/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e atualização das preferências do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const preferenciaDAO                                               = require('../../model/DAO/preferencia/preferenciaDAO')
const { enviarResposta, enviarErroInterno }                        = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos, converterBooleans }    = require('../../utils/controllerHelpers')
const { booleanoBancoValido, camposPermitidos }                    = require('../../utils/validacao')

// ---| Constantes de Configuração e Campos Permitidos |---
const CAMPOS_BOOLEANOS = [
    'receber_notificacoes',
    'som_notificacao',
    'notif_conquistas',
    'notif_titulos',
    'notif_skins',
    'notif_tarefas',
    'notif_avaliacao_dia',
    'notif_exercicios',
    'notif_pomodoro',
    'notif_comunicados',
    'notif_eventos',
    'horario_silencio_ativo',
    'musica_ao_entrar',
    'efeitos_sonoros'
]
const CAMPOS_TEMPO      = ['horario_silencio_inicio', 'horario_silencio_fim']
const CAMPOS_VOLUME     = ['volume_musica', 'volume_sons']
const CAMPOS_PERMITIDOS = [...CAMPOS_BOOLEANOS, ...CAMPOS_TEMPO, ...CAMPOS_VOLUME]

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas e converter indicadores booleanos das preferências
const formatarPreferencias = (preferencias) => converterBooleans(
    removerCampos(preferencias, ['id_preferencia', 'id_aluno']),
    CAMPOS_BOOLEANOS
)

// ---| Funções de Consulta e Atualização de Preferências |---

// Função responsável por garantir o registro padrão e obter as preferências do estudante
const obter = async (request, response) => {
    try {
        await preferenciaDAO.criarPadrao(request.idAluno)

        const preferencias = formatarPreferencias(
            await preferenciaDAO.buscar(request.idAluno)
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, { preferencias })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'obter_preferencias') // 500
    }
}

// Função responsável por validar e atualizar as preferências de notificação, áudio e horário de silêncio
const atualizar = async (request, response) => {
    try {
        const dados = { ...(request.body || {}) }

        if (!Object.keys(dados).length || !camposPermitidos(dados, CAMPOS_PERMITIDOS)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Valida e normaliza campos booleanos para representação numérica (0 ou 1)
        for (const campo of CAMPOS_BOOLEANOS) {
            if (dados[campo] !== undefined) {
                if (!booleanoBancoValido(dados[campo])) {
                    return enviarResposta(response, 'DADOS_INVALIDOS') // 400
                }
                dados[campo] = Number(Boolean(dados[campo]))
            }
        }

        // Valida níveis inteiros de volume entre 0 e 100
        for (const campo of CAMPOS_VOLUME) {
            if (dados[campo] !== undefined) {
                if (!Number.isInteger(Number(dados[campo])) || Number(dados[campo]) < 0 || Number(dados[campo]) > 100) {
                    return enviarResposta(response, 'DADOS_INVALIDOS') // 400
                }
                dados[campo] = Number(dados[campo])
            }
        }

        // Valida o formato de hora (HH:MM ou HH:MM:SS) dos campos de horário de silêncio
        for (const campo of CAMPOS_TEMPO) {
            if (dados[campo] !== undefined && dados[campo] !== null && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(dados[campo])) {
                return enviarResposta(response, 'DADOS_INVALIDOS') // 400
            }
        }

        // Garante que início e fim estejam definidos ao ativar o horário de silêncio
        if (dados.horario_silencio_ativo === 1 && (!dados.horario_silencio_inicio || !dados.horario_silencio_fim)) {
            const atual = await preferenciaDAO.buscar(request.idAluno)

            if (!dados.horario_silencio_inicio && !atual?.horario_silencio_inicio) {
                return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Informe o inicio e o fim do horario de silencio.') // 400
            }
            if (!dados.horario_silencio_fim && !atual?.horario_silencio_fim) {
                return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Informe o inicio e o fim do horario de silencio.') // 400
            }
        }

        await preferenciaDAO.criarPadrao(request.idAluno)
        await preferenciaDAO.atualizar(request.idAluno, dados)

        const preferencias = formatarPreferencias(
            await preferenciaDAO.buscar(request.idAluno)
        )

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, { preferencias })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'atualizar_preferencias') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obter,
    atualizar
}