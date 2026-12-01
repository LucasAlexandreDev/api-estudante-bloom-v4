/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e atualização dos dados de perfil do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const alunoDAO                              = require('../../model/DAO/perfil/alunoDAO')
const armazenamentoService                  = require('../../service/armazenamento/armazenamentoService')
const { enviarResposta, enviarErroInterno } = require('../../config/configMessages')
const { formatarAluno }                     = require('../../utils/controllerHelpers')
const { urlValida }                         = require('../../utils/validacao')
const { normalizarCamposMultipart }         = require('../../utils/multipartFields')

// ---| Funções de Consulta e Atualização de Perfil |---

// Função responsável por obter os dados completos do perfil do estudante autenticado
const obterPerfil = async (request, response) => {
    try {
        const perfil = await alunoDAO.buscarPorId(request.idAluno)

        if (!perfil) {
            return enviarResposta(response, 'PERFIL_NAO_CADASTRADO') // 404
        }

        return enviarResposta(
            response,
            'SUCESSO',
            { aluno: formatarAluno(perfil) }
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'obter_perfil') // 500
    }
}

// Função responsável por atualizar dados cadastrais, foto de perfil e banner do estudante
const atualizarPerfil = async (request, response) => {
    let arquivosEnviados = []
    let perfilAtualizado = false

    try {
        const dados          = normalizarCamposMultipart(request.body || {})
        const permitidos     = ['foto_de_perfil', 'url_banner', 'apelido', 'nome_capivara', 'telefone', 'biografia']
        const arquivos       = request.files || {}
        const possuiArquivos = Boolean(arquivos.foto_de_perfil?.length || arquivos.url_banner?.length)

        // Valida se há dados ou arquivos enviados e se todos os campos são permitidos
        if ((!Object.keys(dados).length && !possuiArquivos) || Object.keys(dados).some((campo) => !permitidos.includes(campo))) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Impede o envio simultâneo de arquivo binário e URL externa para o mesmo campo de mídia
        if (arquivos.foto_de_perfil?.length && dados.foto_de_perfil !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie a foto de perfil como arquivo ou URL, nao os dois.') // 400
        }
        if (arquivos.url_banner?.length && dados.url_banner !== undefined) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie o banner como arquivo ou URL, nao os dois.') // 400
        }

        // Valida tipos e limites de caracteres dos campos textuais opcionais
        if (dados.apelido !== undefined && dados.apelido !== null && (typeof dados.apelido !== 'string' || dados.apelido.length > 50)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }
        if (dados.nome_capivara !== undefined && dados.nome_capivara !== null && (typeof dados.nome_capivara !== 'string' || dados.nome_capivara.length > 50)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }
        if (dados.telefone !== undefined && dados.telefone !== null && (typeof dados.telefone !== 'string' || dados.telefone.length > 15)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }
        if (dados.biografia !== undefined && dados.biografia !== null && (typeof dados.biografia !== 'string' || dados.biografia.length > 255)) {
            return enviarResposta(response, 'DADOS_INVALIDOS') // 400
        }

        // Valida formato de URL caso os links de mídia tenham sido enviados diretamente no corpo
        for (const campo of ['foto_de_perfil', 'url_banner']) {
            if (dados[campo] !== undefined && dados[campo] !== null && !urlValida(dados[campo])) {
                return enviarResposta(response, 'DADOS_INVALIDOS') // 400
            }
        }

        const perfilAtual = await alunoDAO.buscarPorId(request.idAluno)
        if (!perfilAtual) {
            return enviarResposta(response, 'PERFIL_NAO_CADASTRADO') // 404
        }

        // Realiza o upload das novas mídias (foto de perfil e/ou banner) quando anexadas
        const listaArquivos = [
            ...(arquivos.foto_de_perfil || []).map((arquivo) => ({ campo: 'foto_de_perfil', arquivo })),
            ...(arquivos.url_banner || []).map((arquivo) => ({ campo: 'url_banner', arquivo }))
        ]
        arquivosEnviados = await armazenamentoService.enviarArquivos(request.idAluno, listaArquivos)

        const novosDados    = { ...dados }
        const fotoEnviada   = arquivosEnviados.find((arquivo) => arquivo.campo === 'foto_de_perfil')
        const bannerEnviado = arquivosEnviados.find((arquivo) => arquivo.campo === 'url_banner')

        if (fotoEnviada)   novosDados.foto_de_perfil = fotoEnviada.url
        if (bannerEnviado) novosDados.url_banner     = bannerEnviado.url

        await alunoDAO.atualizar(request.idAluno, novosDados)
        perfilAtualizado = true

        // Remove do armazenamento as mídias antigas que foram substituídas ou removidas
        const urlsAntigas = []
        if (novosDados.foto_de_perfil !== undefined && novosDados.foto_de_perfil !== perfilAtual.foto_de_perfil && perfilAtual.foto_de_perfil) {
            urlsAntigas.push(perfilAtual.foto_de_perfil)
        }
        if (novosDados.url_banner !== undefined && novosDados.url_banner !== perfilAtual.url_banner && perfilAtual.url_banner) {
            urlsAntigas.push(perfilAtual.url_banner)
        }
        await armazenamentoService.removerPorUrls(request.idAluno, urlsAntigas)

        const perfil = await alunoDAO.buscarPorId(request.idAluno)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            { aluno: formatarAluno(perfil) }
        ) // 200
    } catch (error) {
        // Realiza rollback dos novos arquivos enviados caso a atualização no banco falhe
        if (!perfilAtualizado && arquivosEnviados.length) {
            await armazenamentoService.removerUploads(request.idAluno, arquivosEnviados)
        }
        return enviarErroInterno(response, error, 'atualizar_perfil') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obterPerfil,
    atualizarPerfil
}