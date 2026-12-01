/*****************************************************************************
 * Objective  : Arquivo responsável por montar a Home do estudante em blocos separados por módulo
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const alunoDAO                               = require('../../model/DAO/perfil/alunoDAO')
const notificacaoDAO                         = require('../../model/DAO/notificacao/notificacaoDAO')
const gamificacaoService                     = require('../../service/gamificacao/gamificacaoService')
const instituicaoService                     = require('../../service/integracao/instituicaoService')
const { formatarAluno }                      = require('../../utils/controllerHelpers')
const { enviarResposta, enviarErroInterno }  = require('../../config/configMessages')

// ---| Funções Auxiliares |---

// Função responsável por extrair o payload de resposta recebido da API de Instituição
const extrairResposta = (resultado) => resultado?.body?.response || {}

// Função responsável por consultar um bloco de informações na API de Instituição com fallback seguro
const obterBloco = async (caminho, idAluno, query = {}) => {
    try {
        const resultado = await instituicaoService.requisitar(caminho, {
            idAluno,
            query
        })

        if (resultado.status < 200 || resultado.status >= 300) {
            return { disponivel: false, dados: null }
        }

        return {
            disponivel : true,
            dados      : extrairResposta(resultado)
        }
    } catch (error) {
        return { disponivel: false, dados: null }
    }
}

// ---| Funções de Montagem da Home |---

// Função responsável por consolidar os dados locais e institucionais da tela inicial do estudante
const obterInicio = async (request, response) => {
    try {
        // Registra a abertura da Home para o indicador de uso noturno sem bloquear o fluxo principal
        try {
            await alunoDAO.registrarAcesso(
                request.idAluno,
                request.headers['x-platform']
            )
        } catch (erroAcesso) {
            console.warn(
                '[Bloom][API-Estudante][registro_acesso]',
                erroAcesso.code || erroAcesso.message
            )
        }

        // Busca em paralelo os dados locais do estudante e as instituições vinculadas
        const [
            perfil,
            gamificacao,
            notificacoes,
            totalNotificacoesNaoLidas,
            instituicoesResultado
        ] = await Promise.all([
            alunoDAO.buscarPorId(request.idAluno),
            gamificacaoService.obterResumo(request.idAluno),
            notificacaoDAO.listar(request.idAluno, true).limit(5),
            notificacaoDAO.contarNaoLidas(request.idAluno),
            obterBloco('/instituicoes', request.idAluno)
        ])

        // Organiza as instituições vinculadas ao estudante
        const instituicoesResposta = instituicoesResultado.dados || {}
        const instituicoes         = instituicoesResposta.instituicoes || { itens: [] }
        const primeiraInstituicao  = (instituicoes.itens || [])[0]

        // Define os valores iniciais padrão dos blocos institucionais
        let contexto = {
            disponivel : true,
            dados      : null
        }

        let eventos = {
            disponivel : true,
            dados      : { eventos: [] }
        }

        let feed = {
            disponivel : true,
            dados      : { publicacoes: [] }
        }

        let aulas = {
            disponivel : true,
            dados      : { aulas: [] }
        }

        // Consulta os blocos institucionais em paralelo quando existe uma instituição vinculada
        if (instituicoesResultado.disponivel && primeiraInstituicao?.id) {
            const idInstituicao = Number(primeiraInstituicao.id)

            ;[contexto, eventos, feed, aulas] = await Promise.all([
                obterBloco(
                    `/instituicoes/${idInstituicao}/contexto`,
                    request.idAluno
                ),
                obterBloco('/eventos', request.idAluno, {
                    instituicao_id : idInstituicao,
                    periodo        : 'proximos',
                    limite         : 3
                }),
                obterBloco('/feed', request.idAluno, {
                    instituicao_id : idInstituicao,
                    limite         : 3
                }),
                obterBloco('/aulas', request.idAluno, {
                    instituicao_id : idInstituicao,
                    data           : new Date().toISOString().slice(0, 10),
                    limite         : 5
                })
            ])
        }

        // Retorna todos os blocos consolidados que compõem a Home do estudante
        return enviarResposta(response, 'SUCESSO', {
            aluno: {
                perfil      : formatarAluno(perfil),
                gamificacao : gamificacao
            },
            instituicao: {
                disponivel : Boolean(instituicoesResultado.disponivel && primeiraInstituicao),
                vinculadas : instituicoes,
                contexto   : contexto
            },
            aulas        : aulas,
            eventos      : eventos,
            feed         : feed,
            notificacoes : {
                itens           : notificacoes,
                total_nao_lidas : totalNotificacoesNaoLidas
            }
        }) // 200
    } catch (error) {
        return enviarErroInterno(
            response,
            error,
            'obter_inicio_estudante'
        ) // 500
    }
}

// ---| Export das Funções |---
module.exports = {
    obterInicio
}