/*****************************************************************************
 * Objective  : Arquivo responsável pela busca de músicas na Jamendo e gerenciamento de favoritos do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const catalogoDAO                           = require('../../model/DAO/catalogo/catalogoDAO')
const musicaDAO                             = require('../../model/DAO/musica/musicaDAO')
const musicaService                         = require('../../service/musica/musicaService')
const gamificacaoService                    = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno } = require('../../config/configMessages')
const { montarRespostaAluno }               = require('../../utils/controllerHelpers')
const { textoValido, validarId }            = require('../../utils/validacao')

// ---| Funções de Busca e Gerenciamento de Músicas |---

// Função responsável por buscar músicas na Jamendo por categoria ou termo e combinar com favoritos
const buscar = async (request, response) => {
    try {
        const termo = typeof request.query.q === 'string'
            ? request.query.q.trim()
            : ''

        const idCategoriaMusica = request.query.id_categoria_musica === undefined
            ? null
            : Number(request.query.id_categoria_musica)

        // O limite padrão acompanha o limite configurado no musicaService
        const limite = request.query.limit === undefined
            ? musicaService.LIMITE_PADRAO
            : Number(request.query.limit)

        const offset = request.query.offset === undefined
            ? 0
            : Number(request.query.offset)

        // Exige um termo de pesquisa ou uma categoria válida
        if (
            (!termo && idCategoriaMusica === null)
            || (termo && !textoValido(termo, 120))
        ) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Informe q ou id_categoria_musica valido.'
            ) // 400
        }

        // Valida o identificador da categoria quando informado
        if (
            idCategoriaMusica !== null
            && !validarId(idCategoriaMusica)
        ) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Valida os parâmetros de paginação
        if (
            !Number.isInteger(limite)
            || limite < 1
            || limite > musicaService.LIMITE_MAXIMO
            || !Number.isInteger(offset)
            || offset < 0
        ) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                `Informe limit entre 1 e ${musicaService.LIMITE_MAXIMO} e offset maior ou igual a zero.`
            ) // 400
        }

        // Consulta a categoria cadastrada no banco do Bloom
        const categoria = idCategoriaMusica === null
            ? null
            : await musicaDAO.buscarCategoria(idCategoriaMusica)

        if (idCategoriaMusica !== null && !categoria) {
            return enviarResposta(
                response,
                'RECURSO_NAO_ENCONTRADO',
                {},
                'Categoria de musica nao encontrada.'
            ) // 404
        }

        // Quando existe um termo de pesquisa, a busca é global; caso contrário, utiliza as tags da categoria na Jamendo
        const categoriaBusca = termo ? null : categoria

        // Consulta as músicas no catálogo externo da Jamendo
        const catalogo = await musicaService.buscarMusicas({
            termo     : termo,
            categoria : categoriaBusca?.nome,
            limite    : limite,
            offset    : offset
        })

        // Busca as músicas favoritas do estudante que correspondem à categoria ou ao termo utilizado na consulta
        const favoritas = await musicaDAO.listarFavoritasParaCatalogo(
            request.idAluno,
            termo ? null : idCategoriaMusica,
            termo
        )

        // Identifica a categoria das músicas quando a consulta foi realizada pelo catálogo de uma categoria do Bloom
        const faixasCatalogo = catalogo.faixas.map((faixa) => ({
            ...faixa,
            categoria_musica: categoriaBusca
                ? categoriaBusca.nome
                : null
        }))

        // Combina os resultados da Jamendo com os favoritos do estudante sem duplicidade
        const resultado = musicaService.combinarCatalogoEFavoritas(
            faixasCatalogo,
            favoritas
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                busca: {
                    termo     : termo || null,
                    categoria : categoriaBusca
                        ? categoriaBusca.nome
                        : null
                },
                paginacao                  : catalogo.pagina,
                criterio_licenca           : catalogo.criterio_licenca,
                total_catalogo_na_pagina   : catalogo.total_catalogo_na_pagina,
                total_catalogo_encontrado  : catalogo.total_catalogo_encontrado,
                favoritas_adicionadas      : resultado.favoritas_adicionadas,
                total                      : resultado.faixas.length,
                faixas                     : resultado.faixas
            })
        ) // 200
    } catch (error) {
        if (error.code === 'SERVICO_EXTERNO_INDISPONIVEL') {
            return enviarResposta(
                response,
                'SERVICO_MUSICA_INDISPONIVEL'
            ) // 503
        }

        if (error.code === 'CONFIGURACAO_MUSICA_INVALIDA') {
            return enviarResposta(
                response,
                'CONFIGURACAO_AUSENTE',
                {},
                error.message
            ) // 500
        }

        if (error.code === 'DADOS_INVALIDOS') {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                error.message
            ) // 400
        }

        return enviarErroInterno(
            response,
            error,
            'buscar_musicas'
        ) // 500
    }
}

// Função responsável por listar as categorias de música cadastradas no Bloom
const listarCategorias = async (request, response) => {
    try {
        const categorias = await catalogoDAO.listar('categoriasMusica')

        return enviarResposta(
            response,
            'SUCESSO',
            {
                categorias : categorias,
                total      : categorias.length
            }
        ) // 200
    } catch (error) {
        return enviarErroInterno(
            response,
            error,
            'listar_categorias_musica'
        ) // 500
    }
}

// Função responsável por listar somente as músicas favoritas do estudante autenticado
const listarFavoritas = async (request, response) => {
    try {
        const favoritas = await musicaDAO.listarFavoritas(request.idAluno)

        const faixas = favoritas.map(
            (musica) => musicaService.normalizarFavorita(musica)
        )

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                favoritas : faixas,
                total     : faixas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(
            response,
            error,
            'listar_favoritas'
        ) // 500
    }
}

// Função responsável por adicionar uma música aos favoritos do estudante e pontuar XP
const adicionarFavorita = async (request, response) => {
    try {
        const dados             = request.body || {}
        const idJamendo         = String(dados.id_jamendo || '')
        const idCategoriaMusica = Number(dados.id_categoria_musica)

        if (
            !/^\d{1,20}$/.test(idJamendo)
            || !validarId(idCategoriaMusica)
        ) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Informe id_jamendo e id_categoria_musica validos.'
            ) // 400
        }

        // Verifica se a categoria informada existe no Bloom
        const categoria = await musicaDAO.buscarCategoria(idCategoriaMusica)

        if (!categoria) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'A categoria de musica informada nao existe.'
            ) // 400
        }

        // Consulta novamente a música na Jamendo para não depender dos metadados enviados pelo aplicativo
        const faixa = await musicaService.buscarMusicaPorId(idJamendo)

        if (!faixa || !faixa.referencia_audio) {
            return enviarResposta(
                response,
                'RECURSO_NAO_ENCONTRADO',
                {},
                'A faixa nao foi encontrada ou nao possui audio/licenca compativel com o uso configurado.'
            ) // 404
        }

        // Verifica se os metadados recebidos respeitam os limites de tamanho das colunas do banco
        if (
            faixa.titulo.length > 150
            || faixa.artista.length > 150
            || (faixa.album && faixa.album.length > 150)
            || faixa.referencia_audio.length > 255
            || (faixa.capa && faixa.capa.length > 255)
            || (
                faixa.url_pagina_original
                && faixa.url_pagina_original.length > 255
            )
            || (
                faixa.licenca_url
                && faixa.licenca_url.length > 255
            )
        ) {
            return enviarResposta(
                response,
                'DADOS_INVALIDOS',
                {},
                'Os metadados retornados excedem os limites do banco de dados.'
            ) // 400
        }

        // Verifica se a música já está registrada para o estudante
        let musica       = await musicaDAO.buscarMusica(request.idAluno, faixa.id_jamendo)
        let musicaCriada = false

        // Organiza os dados que serão armazenados no banco
        const dadosMusica = {
            id_jamendo          : faixa.id_jamendo,
            capa                : faixa.capa,
            titulo              : faixa.titulo,
            artista             : faixa.artista,
            album               : faixa.album,
            referencia_audio    : faixa.referencia_audio,
            duracao_segundos    : faixa.duracao_segundos,
            url_pagina_original : faixa.url_pagina_original,
            licenca_url         : faixa.licenca_url,
            licencas            : faixa.licencas
                ? JSON.stringify(faixa.licencas)
                : null,
            download_permitido  : faixa.download_permitido ? 1 : 0,
            id_categoria_musica : idCategoriaMusica,
            id_aluno            : request.idAluno
        }

        // Cria o registro da música ou atualiza os dados existentes
        if (!musica) {
            const id     = await musicaDAO.criarMusica(dadosMusica)
            musica       = { id }
            musicaCriada = true
        } else {
            await musicaDAO.atualizarMusica(
                request.idAluno,
                musica.id,
                dadosMusica
            )
        }

        // Verifica se a associação de favorito já existe
        const favoritaExistente = await musicaDAO.buscarFavorita(
            request.idAluno,
            musica.id
        )

        if (!favoritaExistente) {
            await musicaDAO.favoritar(
                request.idAluno,
                musica.id
            )
        }

        // Registra a ação na gamificação de forma idempotente
        await gamificacaoService.registrarAcao(
            request.idAluno,
            'MUSICA_FAVORITADA',
            `MUSICA_FAVORITADA:${faixa.id_jamendo}`
        )

        const musicaResposta = {
            ...faixa,
            id_musica        : Number(musica.id),
            categoria_musica : categoria.nome,
            favorita         : true,
            origem           : 'FAVORITA'
        }

        return enviarResposta(
            response,
            favoritaExistente
                ? 'SUCESSO'
                : 'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, {
                musica_criada_para_estudante : musicaCriada,
                repeticao_idempotente        : Boolean(favoritaExistente),
                musica                       : musicaResposta
            })
        ) // 200 ou 201
    } catch (error) {
        if (error.code === 'SERVICO_EXTERNO_INDISPONIVEL') {
            return enviarResposta(
                response,
                'SERVICO_MUSICA_INDISPONIVEL'
            ) // 503
        }

        if (error.code === 'CONFIGURACAO_MUSICA_INVALIDA') {
            return enviarResposta(
                response,
                'CONFIGURACAO_AUSENTE',
                {},
                error.message
            ) // 500
        }

        return enviarErroInterno(
            response,
            error,
            'adicionar_musica_favorita'
        ) // 500
    }
}

// Função responsável por remover uma música da lista de favoritos do estudante
const removerFavorita = async (request, response) => {
    try {
        const id = Number(request.params.idMusica)

        if (!validarId(id)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        const resultado = await musicaDAO.removerFavorita(
            request.idAluno,
            id
        )

        if (Number(resultado?.registros_removidos || 0) === 0) {
            return enviarResposta(
                response,
                'RECURSO_NAO_ENCONTRADO'
            ) // 404
        }

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, {
                musica: {
                    id_musica : id,
                    favorita  : false
                }
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(
            response,
            error,
            'remover_musica_favorita'
        ) // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    buscar,
    listarCategorias,
    listarFavoritas,
    adicionarFavorita,
    removerFavorita
}