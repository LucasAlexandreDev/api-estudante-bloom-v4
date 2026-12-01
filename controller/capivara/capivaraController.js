/*****************************************************************************
* Objective  : Arquivo responsável pela consulta e gerenciamento de personalização do mascote Capivara
* Development: Lucas Alexandre da Silva
* Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const capivaraDAO                            = require('../../model/DAO/capivara/capivaraDAO')
const gamificacaoService                     = require('../../service/gamificacao/gamificacaoService')
const { enviarResposta, enviarErroInterno }  = require('../../config/configMessages')
const { montarRespostaAluno, removerCampos } = require('../../utils/controllerHelpers')
const { validarId }                          = require('../../utils/validacao')

// ---| Funções Auxiliares |---

// Função responsável por remover chaves internas de uma peça do catálogo antes do retorno
const formatarPecaCatalogo = (peca) => removerCampos(
    peca,
    ['id_categoria_peca', 'id_conjunto_capivara', 'id_conquista']
)

// Função responsável por remover chaves internas de uma peça do inventário do estudante
const formatarPecaInventario = (peca) => removerCampos(
    peca,
    ['id_aluno', 'id_item_inventario', 'id_categoria_peca', 'id_conjunto_capivara']
)

// Função responsável por remover chaves internas de uma peça equipada no mascote
const formatarPecaEquipada = (peca) => removerCampos(
    peca,
    ['id_aluno', 'id_categoria_peca', 'id_categoria_cadastrada']
)

// ---| Funções de Consulta e Personalização da Capivara |---

// Função responsável por listar todas as peças disponíveis no catálogo da capivara
const obterCatalogo = async (request, response) => {
    try {
        const pecas = (await capivaraDAO.listarCatalogo()).map(formatarPecaCatalogo)

        return enviarResposta(
            response,
            'SUCESSO',
            { pecas, total: pecas.length }
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_catalogo_capivara') // 500
    }
}

// Função responsável por listar as peças desbloqueadas no inventário do estudante
const obterInventario = async (request, response) => {
    try {
        const pecas = (await capivaraDAO.listarInventario(request.idAluno)).map(formatarPecaInventario)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                inventario : pecas,
                total      : pecas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_inventario_capivara') // 500
    }
}

// Função responsável por listar as peças atualmente equipadas na capivara do estudante
const obterEquipadas = async (request, response) => {
    try {
        const pecas = (await capivaraDAO.listarEquipadas(request.idAluno)).map(formatarPecaEquipada)

        return enviarResposta(
            response,
            'SUCESSO',
            await montarRespostaAluno(request.idAluno, {
                pecas_equipadas : pecas,
                total           : pecas.length
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'listar_capivara_equipada') // 500
    }
}

// Função responsável por equipar uma peça desbloqueada na capivara e registrar XP
const equipar = async (request, response) => {
    try {
        const idPeca = Number(request.params.idPeca)
        if (!validarId(idPeca)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400

        const peca = await capivaraDAO.buscarPeca(idPeca)
        if (!peca) return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404

        // Verifica se o estudante possui a peça desbloqueada antes de equipar
        if (!await capivaraDAO.estaDesbloqueada(request.idAluno, idPeca)) {
            return enviarResposta(
                response,
                'PERFIL_NAO_AUTORIZADO',
                {},
                'Esta peca ainda nao foi desbloqueada pelo estudante.'
            ) // 403
        }

        await capivaraDAO.equipar(request.idAluno, idPeca, peca.id_categoria_peca)

        // Registra a pontuação de gamificação e consulta a lista atualizada de peças equipadas
        await gamificacaoService.registrarAcao(request.idAluno, 'PECA_CAPIVARA_EQUIPADA', `CAPIVARA_EQUIPADA:${idPeca}`)
        const pecas = (await capivaraDAO.listarEquipadas(request.idAluno)).map(formatarPecaEquipada)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                peca_equipada   : formatarPecaCatalogo(peca),
                pecas_equipadas : pecas
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'equipar_peca_capivara') // 500
    }
}

// Função responsável por remover a peça equipada de uma categoria específica da capivara
const desequipar = async (request, response) => {
    try {
        const idCategoria = Number(request.params.idCategoria)
        if (!validarId(idCategoria)) return enviarResposta(response, 'DADOS_INVALIDOS') // 400

        const resultado = await capivaraDAO.desequipar(request.idAluno, idCategoria)
        if (Number(resultado?.registros_removidos || 0) === 0) {
            return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
        }

        const pecas = (await capivaraDAO.listarEquipadas(request.idAluno)).map(formatarPecaEquipada)

        return enviarResposta(
            response,
            'RECURSO_ATUALIZADO',
            await montarRespostaAluno(request.idAluno, {
                pecas_equipadas: pecas
            })
        ) // 200
    } catch (error) {
        return enviarErroInterno(response, error, 'desequipar_peca_capivara') // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obterCatalogo,
    obterInventario,
    obterEquipadas,
    equipar,
    desequipar
}