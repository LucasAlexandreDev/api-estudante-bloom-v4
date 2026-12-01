/*****************************************************************************
* Objective  : Arquivo responsável pela validação, tratamento e manipulação de dados para o CRUD de Anotação
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const anotacaoDAO                                  = require('../../model/DAO/anotacao/anotacaoDAO')
const gamificacaoService                           = require('../../service/gamificacao/gamificacaoService')
const armazenamentoService                         = require('../../service/armazenamento/armazenamentoService')
const { enviarResposta, enviarErroInterno }        = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos }       = require('../../utils/controllerHelpers')
const { validarId, textoValido, urlValida }        = require('../../utils/validacao')
const { normalizarCamposMultipart }                = require('../../utils/multipartFields')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas do objeto de anotação antes do retorno
const formatarAnotacao = (item) => removerCampos(item, ['id_aluno', 'id_categoria_anotacao'])

// Função responsável por validar os campos permitidos e os tipos de dados da anotação
const validarDados = (dados, criacao = false) => {
    const campos = ['titulo', 'url_foto_capa', 'texto_conteudo', 'id_categoria_anotacao']

    if (Object.keys(dados).some((campo) => !campos.includes(campo)))                                                                 return false
    if (criacao && (!textoValido(dados.titulo, 100) || !validarId(dados.id_categoria_anotacao)))                                     return false
    if (dados.titulo !== undefined && !textoValido(dados.titulo, 100))                                                               return false
    if (dados.id_categoria_anotacao !== undefined && !validarId(dados.id_categoria_anotacao))                                        return false
    if (dados.url_foto_capa !== undefined && dados.url_foto_capa !== null && !urlValida(dados.url_foto_capa))                        return false
    if (dados.texto_conteudo !== undefined && dados.texto_conteudo !== null && typeof dados.texto_conteudo !== 'string')             return false

    return true
}

// ---| Funções do CRUD |---

// Função responsável por listar todas as anotações vinculadas ao aluno autenticado
const listar = async (request, response) => {
    try {
        const anotacoes = (await anotacaoDAO.listar(request.idAluno)).map(formatarAnotacao)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, { anotacoes, total: anotacoes.length })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_anotacoes') // 500
    }
}

// Função responsável por buscar uma anotação específica pelo ID
const buscarPorId = async (request, response) => {
    try {
        const id = Number(request.params.id)
        if (!validarId(id)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400

        const item = await anotacaoDAO.buscarPorId(request.idAluno, id)

        return item
            ? enviarResposta(response, 'SUCESSO', await montarRespostaAluno(request.idAluno, { anotacao: formatarAnotacao(item) })) // 200
            : enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
    } catch (error) {
        return enviarErroInterno(response, error, 'buscar_anotacao') // 500
    }
}

// Função responsável por criar uma nova anotação, gerenciar upload de capa e registrar XP
const criar = async (request, response) => {
    let arquivosEnviados = []
    let anotacaoCriada   = false

    try {
        const dados = normalizarCamposMultipart(request.body || {})

        if (!validarDados(dados, true)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        if (request.files?.icone?.length && dados.url_foto_capa !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie a capa como arquivo ou URL, nao os dois.') // 400
        }

        // Realiza o upload da imagem de capa caso enviada via multipart
        arquivosEnviados = await armazenamentoService.enviarArquivos(
            request.idAluno,
            (request.files?.icone || []).map((arquivo) => ({ campo: 'icone', arquivo }))
        )

        const iconeEnviado = arquivosEnviados.find((arquivo) => arquivo.campo === 'icone')
        const urlFotoCapa  = iconeEnviado ? iconeEnviado.url : (dados.url_foto_capa || null)

        const id = await anotacaoDAO.criar({
            titulo                : dados.titulo.trim(),
            url_foto_capa         : urlFotoCapa,
            texto_conteudo        : dados.texto_conteudo || null,
            ultima_atualizacao    : new Date(),
            id_aluno              : request.idAluno,
            id_categoria_anotacao : Number(dados.id_categoria_anotacao)
        })
        anotacaoCriada = true

        // Registra a pontuação de gamificação e busca o registro recém-criado
        await gamificacaoService.registrarAcao(request.idAluno, 'ANOTACAO_CRIADA', `ANOTACAO:${id}`)
        const anotacao = await anotacaoDAO.buscarPorId(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_CRIADO',
            await montarRespostaAluno(request.idAluno, { anotacao: formatarAnotacao(anotacao) })
        ) // 201
    } catch (error) {
        // Realiza rollback do arquivo enviado caso a gravação no banco falhe
        if (!anotacaoCriada && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }
        return enviarErroInterno(response, error, 'criar_anotacao') // 500
    }
}

// Função responsável por atualizar os dados de uma anotação existente e substituir a capa se necessário
const atualizar = async (request, response) => {
    let arquivosEnviados   = []
    let anotacaoAtualizada = false

    try {
        const dados         = normalizarCamposMultipart(request.body || {})
        const id            = Number(request.params.id)
        const possuiArquivo = Boolean(request.files?.icone?.length)

        if (!validarId(id))                                                                  return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        if ((!Object.keys(dados).length && !possuiArquivo) || !validarDados(dados))          return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        if (possuiArquivo && dados.url_foto_capa !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie a capa como arquivo ou URL, nao os dois.') // 400
        }

        const atual = await anotacaoDAO.buscarPorId(request.idAluno, id)
        if (!atual) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        // Realiza o upload da nova capa caso enviada na requisição
        arquivosEnviados = await armazenamentoService.enviarArquivos(
            request.idAluno,
            (request.files?.icone || []).map((arquivo) => ({ campo: 'icone', arquivo }))
        )

        const iconeEnviado = arquivosEnviados.find((arquivo) => arquivo.campo === 'icone')
        const atualizacao  = { ...dados, ultima_atualizacao: new Date() }

        if (iconeEnviado)       atualizacao.url_foto_capa = iconeEnviado.url
        if (atualizacao.titulo) atualizacao.titulo        = atualizacao.titulo.trim()

        await anotacaoDAO.atualizar(request.idAluno, id, atualizacao)
        anotacaoAtualizada = true

        // Remove a imagem anterior do armazenamento quando substituída ou removida
        if (
            atualizacao.url_foto_capa !== undefined &&
            atualizacao.url_foto_capa !== atual.url_foto_capa &&
            atual.url_foto_capa
        ) {
            await armazenamentoService.removerPorUrls(
                request.idAluno,
                [atual.url_foto_capa]
            )
        }

        const anotacao = await anotacaoDAO.buscarPorId(request.idAluno, id)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, { anotacao: formatarAnotacao(anotacao) })
        ) // 200
    } catch (error) {
        // Realiza rollback do novo arquivo enviado caso a atualização no banco falhe
        if (!anotacaoAtualizada && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }
        return enviarErroInterno(response, error, 'atualizar_anotacao') // 500
    }
}

// Função responsável por excluir uma anotação e remover sua capa do armazenamento
const remover = async (request, response) => {
    try {
        const id = Number(request.params.id)
        if (!validarId(id)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400

        const anotacao = await anotacaoDAO.buscarPorId(request.idAluno, id)
        if (!anotacao) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        await anotacaoDAO.remover(request.idAluno, id)

        if (anotacao.url_foto_capa) {
            await armazenamentoService.removerPorUrls(request.idAluno, [anotacao.url_foto_capa])
        }

        return enviarResposta(
            response,
            'RECURSO_EXCLUIDO',
            await montarRespostaAluno(request.idAluno, { id_anotacao: id })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'remover_anotacao') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    listar,
    buscarPorId,
    criar,
    atualizar,
    remover
}