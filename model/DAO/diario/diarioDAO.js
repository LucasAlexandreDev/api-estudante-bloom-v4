/*****************************************************************************
 * Objective  : Consultar e persistir registros de diário do estudante
 * Version    : 4.0
*****************************************************************************/

const knex = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')
const { HUMORES_PERMITIDOS, converterDataLocalParaUTC } = require('../../../utils/diarioFiltros')

const escaparLike = (valor) => String(valor).replace(/[\\%_]/g, '\\$&')

const aplicarFiltros = (consulta, filtros = {}) => {
    if (filtros.busca) {
        consulta = consulta.where('relato_do_dia', 'like', `%${escaparLike(filtros.busca)}%`)
    }

    if (filtros.marcados) consulta = consulta.where('marca_pagina', 1)
    if (filtros.inicio) consulta = consulta.where('data_hora_registro', '>=', converterDataLocalParaUTC(filtros.inicio))
    if (filtros.fim) consulta = consulta.where('data_hora_registro', '<=', converterDataLocalParaUTC(filtros.fim, true))
    if (filtros.id_instituicao) consulta = consulta.where('id_instituicao', filtros.id_instituicao)
    if (filtros.humores?.length) consulta = consulta.whereIn('codigo_humor', filtros.humores)

    return consulta
}

const listar = async (idAluno, filtros = {}) => aplicarFiltros(
    knex('vw_diarios_estudante').where({ id_aluno: idAluno }),
    filtros
).orderBy('data_hora_registro', 'desc')

const listarMarcaPaginas = async (idAluno, filtros = {}) => {
    let consulta = knex('vw_diarios_estudante')
        .where({ id_aluno: idAluno, marca_pagina: 1 })

    if (filtros.cor_marca_pagina) {
        consulta = consulta.where('cor_marca_pagina', filtros.cor_marca_pagina)
    }
    if (filtros.nome_marca_pagina) {
        consulta = consulta.where('nome_marca_pagina', filtros.nome_marca_pagina)
    }

    return consulta.orderBy('data_hora_registro', 'desc')
}

const buscarPorId = async (idAluno, idDiario) => knex('vw_diarios_estudante')
    .where({ id_aluno: idAluno, id_diario: idDiario })
    .first()

const listarFotos = async (idAluno, idDiario) => knex('vw_fotos_diario_estudante')
    .where({ id_aluno: idAluno, id_diario: idDiario })

const listarFatores = async (idAluno, idDiario) => knex('vw_fatores_impacto_diario_estudante')
    .where({ id_aluno: idAluno, id_diario: idDiario })

// Verifica se o nome do arquivo esta associado a audio ou foto de algum Diario do aluno
const arquivoPertenceAoDiario = async (idAluno, nomeArquivo) => {
    const escaparLike = (valor) => String(valor).replace(/[\\%_]/g, '\\$&')
    const sufixo = `%/${escaparLike(nomeArquivo)}`

    const audio = await knex('vw_diarios_estudante')
        .select('id_diario')
        .where({ id_aluno: idAluno })
        .where('audio_url', 'like', sufixo)
        .first()

    if (audio) return true

    const foto = await knex('vw_fotos_diario_estudante')
        .select('id_diario')
        .where({ id_aluno: idAluno })
        .where('url_foto', 'like', sufixo)
        .first()

    return Boolean(foto)
}

const validarHumorPermitido = async (idHumor, transacao = knex) => {
    const humor = await transacao('tbl_humor')
        .select('id', 'codigo', 'ativo')
        .where({ id: idHumor, ativo: 1 })
        .first()

    return Boolean(humor && HUMORES_PERMITIDOS.includes(humor.codigo))
}

const validarInstituicaoMatriculada = async (idAluno, idInstituicao, transacao = knex) => {
    if (idInstituicao === null || idInstituicao === undefined) return true

    const matricula = await transacao('tbl_matricula')
        .select('id')
        .where({ id_aluno: idAluno, id_instituicao: idInstituicao, ativa: 1 })
        .first()

    return Boolean(matricula)
}

const inserirRelacionamentos = async (transacao, idDiario, fotos = [], fatores = []) => {
    for (const urlFoto of fotos) {
        const [idFoto] = await transacao('tbl_foto').insert({ url_foto: urlFoto })
        await transacao('tbl_foto_diario').insert({ id_foto: idFoto, id_diario: idDiario })
    }

    if (fatores.length) {
        await transacao('tbl_diario_fator_impacto').insert(
            fatores.map((idFator) => ({ id_diario: idDiario, id_fator_impacto: Number(idFator) }))
        )
    }
}

const criar = async (dados) => knex.transaction(async (transacao) => {
    if (!await validarHumorPermitido(Number(dados.id_humor), transacao)) {
        throw Object.assign(new Error('O humor informado não está entre as opções permitidas.'), { code: 'HUMOR_NAO_PERMITIDO' })
    }

    if (!await validarInstituicaoMatriculada(dados.id_aluno, dados.id_instituicao, transacao)) {
        throw Object.assign(new Error('O estudante não possui matrícula ativa na instituição informada.'), { code: 'INSTITUICAO_SEM_VINCULO' })
    }

    const [idDiario] = await transacao('tbl_diario').insert({
        data_hora_registro: dados.data_hora_registro,
        relato_do_dia: dados.relato_do_dia,
        audio_url: dados.audio_url,
        id_aluno: dados.id_aluno,
        id_humor: dados.id_humor,
        marca_pagina: dados.marca_pagina,
        nome_marca_pagina: dados.nome_marca_pagina,
        cor_marca_pagina: dados.cor_marca_pagina,
        id_instituicao: dados.id_instituicao ?? null
    })

    await inserirRelacionamentos(transacao, idDiario, dados.fotos || [], dados.fatores_impacto || [])
    return { id_diario: Number(idDiario) }
})

const atualizar = async (dados) => knex.transaction(async (transacao) => {
    const atual = await transacao('tbl_diario')
        .select('id', 'id_aluno')
        .where({ id: dados.id_diario, id_aluno: dados.id_aluno })
        .forUpdate()
        .first()

    if (!atual) return null

    if (dados.validar_humor && !await validarHumorPermitido(Number(dados.id_humor), transacao)) {
        throw Object.assign(new Error('O humor informado não está entre as opções permitidas.'), { code: 'HUMOR_NAO_PERMITIDO' })
    }

    if (dados.validar_instituicao && !await validarInstituicaoMatriculada(dados.id_aluno, dados.id_instituicao, transacao)) {
        throw Object.assign(new Error('O estudante não possui matrícula ativa na instituição informada.'), { code: 'INSTITUICAO_SEM_VINCULO' })
    }

    await transacao('tbl_diario')
        .where({ id: dados.id_diario, id_aluno: dados.id_aluno })
        .update({
            data_hora_registro: dados.data_hora_registro,
            relato_do_dia: dados.relato_do_dia,
            audio_url: dados.audio_url,
            id_humor: dados.id_humor,
            marca_pagina: dados.marca_pagina,
            nome_marca_pagina: dados.nome_marca_pagina,
            cor_marca_pagina: dados.cor_marca_pagina,
            id_instituicao: dados.id_instituicao ?? null
        })

    await transacao('tbl_foto_diario').where({ id_diario: dados.id_diario }).delete()
    await transacao('tbl_diario_fator_impacto').where({ id_diario: dados.id_diario }).delete()
    await inserirRelacionamentos(transacao, dados.id_diario, dados.fotos || [], dados.fatores_impacto || [])

    return { id_diario: Number(dados.id_diario) }
})

const remover = async (idDiario, idAluno) => executarProcedure(
    'sp_excluir_diario',
    [idDiario, idAluno]
)

module.exports = {
    listar,
    listarMarcaPaginas,
    buscarPorId,
    listarFotos,
    listarFatores,
    arquivoPertenceAoDiario,
    validarHumorPermitido,
    validarInstituicaoMatriculada,
    criar,
    atualizar,
    remover
}
