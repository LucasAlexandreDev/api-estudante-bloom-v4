/*****************************************************************************
 * Objective  : Arquivo responsável pelas regras de negócio de gamificação, cálculo de progresso de conquistas, desbloqueio de recompensas e registro de XP
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs e Serviços |---
const knex                  = require('../../model/database_config/knexConfig')
const { executarProcedure } = require('../../utils/sqlProcedures')
const { RECOMPENSAS_XP }    = require('../../config/gamificacao')
const gamificacaoDAO        = require('../../model/DAO/gamificacao/gamificacaoDAO')

// ---| Funções Auxiliares de Cálculo e Notificação |---

// Função responsável por calcular a sequência atual de dias consecutivos a partir das datas registradas
const calcularDiasConsecutivos = (registros) => {
    const datas = [
        ...new Set(registros.map((registro) => String(registro.data_hora).slice(0, 10)))
    ].sort((a, b) => b.localeCompare(a))

    if (!datas.length) return 0

    let total    = 1
    let anterior = new Date(`${datas[0]}T00:00:00Z`)

    for (let i = 1; i < datas.length; i += 1) {
        const atual = new Date(`${datas[i]}T00:00:00Z`)

        if (Math.round((anterior - atual) / 86400000) !== 1) break

        total   += 1
        anterior = atual
    }

    return total
}

// Função responsável por verificar permissão e gerar notificação de conquista desbloqueada para o estudante
const notificarConquista = async (idAluno, conquista, tipoConquista) => {
    const tipo      = String(tipoConquista || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
    const categoria = tipo === 'skin' ? 'SKINS' : (tipo === 'titulo' ? 'TITULOS' : 'CONQUISTAS')

    const permitido = await knex.raw(
        'SELECT fn_notificacao_permitida(?, ?, CURRENT_TIME()) AS permitido',
        [idAluno, categoria]
    )

    const linha = permitido?.[0]?.[0]
    if (!linha || Number(linha.permitido) !== 1) return

    await knex('tbl_notificacao').insert({
        titulo        : 'Nova conquista desbloqueada',
        mensagem      : `Voce desbloqueou a conquista ${conquista.nome}`,
        imagem_url    : conquista.icone_url || null,
        lida          : 0,
        data_hora     : knex.fn.now(),
        id_comunicado : null,
        id_aluno      : idAluno
    })
}

// Função responsável por desbloquear skins da capivara ou equipar títulos associados a uma conquista
const desbloquearRecompensasConquista = async (idAluno, conquista) => {
    const tipos = String(conquista.tipo_conquista || conquista.tipo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

    // Desbloqueia todas as peças pertencentes ao conjunto da conquista quando for do tipo skin
    if (tipos === 'skin') {
        const pecas = await knex('tbl_peca_capivara')
            .select('tbl_peca_capivara.id')
            .join('tbl_conjunto_capivara', 'tbl_conjunto_capivara.id', 'tbl_peca_capivara.id_conjunto_capivara')
            .where('tbl_conjunto_capivara.id_conquista', conquista.id)

        for (const peca of pecas) {
            await knex('tbl_aluno_peca_desbloqueada')
                .insert({
                    id_aluno         : idAluno,
                    id_peca_capivara : peca.id
                })
                .onConflict(['id_aluno', 'id_peca_capivara'])
                .ignore()
        }
    }

    // Atualiza o título atual do estudante quando a conquista for do tipo título
    if (tipos === 'titulo') {
        const titulo = await knex('tbl_titulo')
            .select('id')
            .where({ id_conquista: conquista.id })
            .first()

        if (titulo) {
            await knex('tbl_aluno')
                .where({ id: idAluno })
                .update({ id_titulo_atual: titulo.id })
        }
    }
}

// ---| Funções Principais de Gamificação e Progresso |---

// Função responsável por avaliar as regras ativas da ação, atualizar o progresso e processar conquistas desbloqueadas
const atualizarConquistas = async (idAluno, codigoAcao) => {
    const regras        = await gamificacaoDAO.listarRegras(codigoAcao)
    const desbloqueadas = []

    for (const regra of regras) {
        const atual = await gamificacaoDAO.buscarProgresso(idAluno, regra.id_conquista)

        // Garante que recompensas de conquistas já concluídas estejam devidamente aplicadas
        if (atual && atual.data_conclusao) {
            const conquistaConcluida = await gamificacaoDAO.buscarConquista(regra.id_conquista)

            if (conquistaConcluida) {
                await desbloquearRecompensasConquista(idAluno, {
                    ...conquistaConcluida,
                    id: regra.id_conquista
                })
            }

            continue
        }

        let progresso = 0

        if (regra.tipo_regra === 'DIAS_CONSECUTIVOS') {
            const datas = await gamificacaoDAO.listarDatasAcoes(idAluno, codigoAcao)
            progresso   = calcularDiasConsecutivos(datas)
        } else {
            progresso = await gamificacaoDAO.contarAcoes(idAluno, codigoAcao)
        }

        const concluida = progresso >= Number(regra.quantidade_requerida)

        await executarProcedure(
            'sp_atualizar_progresso_conquista',
            [idAluno, regra.id_conquista, progresso, concluida ? 1 : 0]
        )

        if (concluida) {
            const conquista = await gamificacaoDAO.buscarConquista(regra.id_conquista)

            if (conquista) {
                await desbloquearRecompensasConquista(idAluno, {
                    ...conquista,
                    id: regra.id_conquista
                })

                await notificarConquista(idAluno, conquista, conquista.tipo_conquista)
                desbloqueadas.push(conquista)
            }
        }
    }

    return desbloqueadas
}

// Função responsável por registrar a pontuação XP da ação do estudante e disparar a verificação de conquistas
const registrarAcao = async (idAluno, codigoAcao, chaveIdempotencia) => {
    const xp         = Number(RECOMPENSAS_XP[codigoAcao] || 0)
    const resultado  = await executarProcedure(
        'sp_registrar_acao_gamificacao',
        [idAluno, codigoAcao, xp, chaveIdempotencia]
    )
    const conquistas = await atualizarConquistas(idAluno, codigoAcao)

    return {
        ...(resultado || {}),
        conquistas_desbloqueadas: conquistas
    }
}

// Função responsável por consultar o resumo de gamificação do estudante com fallback padrão inicial
const obterResumo = async (idAluno) => {
    const resumo = await gamificacaoDAO.buscarResumo(idAluno)

    return resumo || {
        id_aluno                 : idAluno,
        xp_total                 : 0,
        nivel                    : 1,
        xp_para_proximo_nivel    : 100,
        percentual_proximo_nivel : 0
    }
}

// ---| Export das Funções |---
module.exports = {
    registrarAcao,
    atualizarConquistas,
    obterResumo,
    calcularDiasConsecutivos
}