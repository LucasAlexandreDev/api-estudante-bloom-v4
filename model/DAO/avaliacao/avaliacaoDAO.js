/*****************************************************************************
 * Objective  : Arquivo responsável por consultar e persistir as avaliações de aula do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Avaliações e Catálogos Relacionados |---

// Função responsável por listar as avaliações de aula do estudante com filtros de data e instituição
const listar = async (idAluno, filtros = {}) => {
    let consulta = knex('vw_avaliacoes_materia_estudante')
        .where({ id_aluno: idAluno })
        .orderBy('data_hora_registro', 'desc')

    if (filtros.inicio)        consulta = consulta.where('data_avaliacao', '>=', filtros.inicio)
    if (filtros.fim)           consulta = consulta.where('data_avaliacao', '<=', filtros.fim)
    if (filtros.idInstituicao) consulta = consulta.where({ id_instituicao: filtros.idInstituicao })

    return consulta
        .limit(filtros.limite || 50)
        .offset(filtros.offset || 0)
}

// Função responsável por buscar uma avaliação de aula específica do estudante
const buscarPorId = async (idAluno, idAvaliacao) => knex('vw_avaliacoes_materia_estudante')
    .where({
        id_aluno             : idAluno,
        id_avaliacao_materia : idAvaliacao
    })
    .first()

// Função responsável por listar as fotos vinculadas a uma avaliação de aula
const listarFotos = async (idAluno, idAvaliacao) => knex('vw_fotos_avaliacao_estudante')
    .where({
        id_aluno             : idAluno,
        id_avaliacao_materia : idAvaliacao
    })
    .orderBy('id_relacionamento_foto', 'asc')

// Função responsável por listar os fatores de impacto vinculados a uma avaliação de aula
const listarImpactos = async (idAluno, idAvaliacao) => knex('vw_fatores_impacto_avaliacao_estudante')
    .where({
        id_aluno             : idAluno,
        id_avaliacao_materia : idAvaliacao
    })
    .orderBy('id_fator_impacto', 'asc')

// Função responsável por listar os fatores de influência vinculados a uma avaliação de aula
const listarInfluencias = async (idAluno, idAvaliacao) => knex('vw_fatores_influencia_avaliacao_estudante')
    .where({
        id_aluno             : idAluno,
        id_avaliacao_materia : idAvaliacao
    })
    .orderBy('id_fator_influencia', 'asc')

// Função responsável por buscar um humor ativo pelo ID numérico ou código textual
const buscarHumor = async (valor) => {
    const texto = String(valor || '').trim()
    if (!texto) return null

    const consulta = knex('tbl_humor').where({ ativo: 1 })

    if (/^\d+$/.test(texto)) consulta.where({ id: Number(texto) })
    else                     consulta.where({ codigo: texto })

    return consulta
        .select('id', 'nome', 'codigo', 'categoria_analitica', 'icone_url')
        .first()
}

// Função responsável por resolver e validar fatores ativos (impacto ou influência) por ID ou código
const resolverFatores = async (tabela, valores) => {
    const lista = [...new Set((Array.isArray(valores) ? valores : []).map((valor) => String(valor).trim()).filter(Boolean))]
    if (!lista.length) return []

    const numericos = lista.every((valor) => /^\d+$/.test(valor))
    const consulta  = knex(tabela).where({ ativo: 1 })

    if (numericos) consulta.whereIn('id', lista.map(Number))
    else           consulta.whereIn('codigo', lista)

    const registros = await consulta.select('id', 'codigo', 'nome')

    if (registros.length !== lista.length) {
        const error = new Error(`Um ou mais fatores informados nao existem em ${tabela}.`)
        error.code  = 'FATOR_INVALIDO'
        throw error
    }

    return registros
}

// ---| Funções de Persistência Transacional (Criação, Atualização e Exclusão) |---

// Função responsável por registrar uma nova avaliação de aula e seus relacionamentos em transação única
const criar = async (dados) => knex.transaction(async (transacao) => {
    await transacao('tbl_materia_aluno')
        .insert({
            id_materia : dados.id_materia,
            id_aluno   : dados.id_aluno
        })
        .onConflict(['id_materia', 'id_aluno'])
        .ignore()

    const materiaAluno = await transacao('tbl_materia_aluno')
        .select('id')
        .where({
            id_materia : dados.id_materia,
            id_aluno   : dados.id_aluno
        })
        .first()

    if (!materiaAluno) {
        throw new Error('Nao foi possivel criar o vinculo da materia com o estudante.')
    }

    // Impede duplicidade de avaliação para a mesma matrícula, matéria/turma e data de aula
    const existente = await transacao('tbl_avaliacao_materia')
        .where({
            id_matricula     : dados.id_matricula,
            id_materia_turma : dados.id_materia_turma,
            data_aula        : dados.data_aula
        })
        .first('id')

    if (existente) {
        const error = new Error('Esta aula ja possui uma avaliacao registrada.')
        error.code  = 'ER_DUP_ENTRY'
        throw error
    }

    const [idAvaliacao] = await transacao('tbl_avaliacao_materia').insert({
        data_avaliacao     : dados.data_avaliacao,
        data_aula          : dados.data_aula,
        data_hora_registro : transacao.fn.now(),
        descricao          : dados.descricao,
        id_materia_aluno   : materiaAluno.id,
        id_humor           : dados.id_humor,
        anonima            : dados.anonima,
        nivel_estresse     : dados.nivel_estresse,
        chave_idempotencia : dados.chave_idempotencia,
        id_matricula       : dados.id_matricula,
        id_materia_turma   : dados.id_materia_turma,
        id_aula_ocorrencia : dados.id_aula_ocorrencia,
        audio_url          : dados.audio_url || null
    })

    // Persiste fotos anexadas e cria o vínculo com a avaliação
    if (dados.fotos?.length) {
        const idsFotos = []

        for (const foto of dados.fotos) {
            const [idFoto] = await transacao('tbl_foto').insert({ url_foto: foto })
            idsFotos.push(Number(idFoto))
        }

        await transacao('tbl_foto_avaliacao').insert(
            idsFotos.map((idFoto) => ({
                id_avaliacao_materia : idAvaliacao,
                id_foto              : idFoto
            }))
        )
    }

    // Persiste os fatores de impacto associados
    if (dados.impactos.length) {
        await transacao('tbl_avaliacao_fator_impacto').insert(
            dados.impactos.map((item) => ({
                id_avaliacao_materia : idAvaliacao,
                id_fator_impacto     : item.id
            }))
        )
    }

    // Persiste os fatores de influência associados
    if (dados.influencias.length) {
        await transacao('tbl_avaliacao').insert(
            dados.influencias.map((item) => ({
                id_avaliacao_materia : idAvaliacao,
                id_fator_influencia  : item.id
            }))
        )
    }

    await transacao('tbl_aluno')
        .where({ id: dados.id_aluno })
        .increment('total_de_registros', 1)

    return Number(idAvaliacao)
})

// Função responsável por atualizar uma avaliação de aula e sincronizar fatores e fotos em transação
const atualizar = async (idAluno, idAvaliacao, dados) => knex.transaction(async (transacao) => {
    const atual = await transacao('vw_avaliacoes_materia_estudante')
        .where({
            id_aluno             : idAluno,
            id_avaliacao_materia : idAvaliacao
        })
        .first()

    if (!atual) return false

    const campos = {}
    if (dados.descricao      !== undefined) campos.descricao      = dados.descricao
    if (dados.id_humor       !== undefined) campos.id_humor       = dados.id_humor
    if (dados.anonima        !== undefined) campos.anonima        = dados.anonima
    if (dados.nivel_estresse !== undefined) campos.nivel_estresse = dados.nivel_estresse
    if (dados.audio_url      !== undefined) campos.audio_url      = dados.audio_url
    if (dados.atualizado_em  !== false)     campos.atualizado_em  = transacao.fn.now()

    if (Object.keys(campos).length) {
        await transacao('tbl_avaliacao_materia')
            .where({ id: idAvaliacao })
            .update(campos)
    }

    // Substitui os fatores de impacto quando enviados na atualização
    if (dados.impactos !== undefined) {
        await transacao('tbl_avaliacao_fator_impacto')
            .where({ id_avaliacao_materia: idAvaliacao })
            .del()

        if (dados.impactos.length) {
            await transacao('tbl_avaliacao_fator_impacto').insert(
                dados.impactos.map((item) => ({
                    id_avaliacao_materia : idAvaliacao,
                    id_fator_impacto     : item.id
                }))
            )
        }
    }

    // Substitui os fatores de influência quando enviados na atualização
    if (dados.influencias !== undefined) {
        await transacao('tbl_avaliacao')
            .where({ id_avaliacao_materia: idAvaliacao })
            .del()

        if (dados.influencias.length) {
            await transacao('tbl_avaliacao').insert(
                dados.influencias.map((item) => ({
                    id_avaliacao_materia : idAvaliacao,
                    id_fator_influencia  : item.id
                }))
            )
        }
    }

    // Substitui as fotos vinculadas removendo os registros anteriores
    if (dados.fotos !== undefined) {
        const relacoes = await transacao('tbl_foto_avaliacao')
            .where({ id_avaliacao_materia: idAvaliacao })
            .select('id_foto')

        const idsAntigos = relacoes.map((item) => item.id_foto)

        await transacao('tbl_foto_avaliacao')
            .where({ id_avaliacao_materia: idAvaliacao })
            .del()

        if (idsAntigos.length) {
            await transacao('tbl_foto')
                .whereIn('id', idsAntigos)
                .del()
        }

        if (dados.fotos.length) {
            const idsFotos = []

            for (const url of dados.fotos) {
                const [idFoto] = await transacao('tbl_foto').insert({ url_foto: url })
                idsFotos.push(Number(idFoto))
            }

            await transacao('tbl_foto_avaliacao').insert(
                idsFotos.map((idFoto) => ({
                    id_avaliacao_materia : idAvaliacao,
                    id_foto              : idFoto
                }))
            )
        }
    }

    return true
})

// Função responsável por excluir uma avaliação de aula, suas dependências e decrementar o contador do estudante
const remover = async (idAluno, idAvaliacao) => knex.transaction(async (transacao) => {
    const atual = await transacao('vw_avaliacoes_materia_estudante')
        .where({
            id_aluno             : idAluno,
            id_avaliacao_materia : idAvaliacao
        })
        .first('id_avaliacao_materia')

    if (!atual) return false

    const fotos = await transacao('tbl_foto_avaliacao')
        .where({ id_avaliacao_materia: idAvaliacao })
        .select('id_foto')

    const idsFotos = fotos.map((item) => item.id_foto)

    await transacao('tbl_foto_avaliacao')
        .where({ id_avaliacao_materia: idAvaliacao })
        .del()

    if (idsFotos.length) {
        await transacao('tbl_foto')
            .whereIn('id', idsFotos)
            .del()
    }

    await transacao('tbl_avaliacao_fator_impacto')
        .where({ id_avaliacao_materia: idAvaliacao })
        .del()

    await transacao('tbl_avaliacao')
        .where({ id_avaliacao_materia: idAvaliacao })
        .del()

    await transacao('tbl_avaliacao_materia')
        .where({ id: idAvaliacao })
        .del()

    await transacao('tbl_aluno')
        .where({ id: idAluno })
        .decrement('total_de_registros', 1)

    return true
})

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    listarFotos,
    listarImpactos,
    listarInfluencias,
    buscarHumor,
    resolverFatores,
    criar,
    atualizar,
    remover
}