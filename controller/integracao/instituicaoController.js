/*****************************************************************************
 * Objective  : Arquivo responsável por encaminhar consultas e ações do estudante para a API de Instituição
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const instituicaoService = require('../../service/integracao/instituicaoService')
const { enviarResposta } = require('../../config/configMessages')

// ---| Funções Auxiliares de Segurança e Reescrita de URLs |---

// Função responsável por remover chaves de identificação de aluno do corpo ou query para evitar spoofing
const removerIdentificadoresAluno = (valor) => {
    if (Array.isArray(valor)) {
        return valor.map(removerIdentificadoresAluno)
    }

    if (!valor || typeof valor !== 'object') {
        return valor
    }

    return Object.fromEntries(
        Object.entries(valor)
            .filter(([chave]) => !['id_aluno', 'idaluno', 'id_estudante', 'idestudante'].includes(
                chave.toLowerCase().replace(/[^a-z0-9]/g, '')
            ))
            .map(([chave, conteudo]) => [chave, removerIdentificadoresAluno(conteudo)])
    )
}

// Função responsável por montar URLs públicas da API Estudante para isolar o gateway interno
const montarUrlPublicaEstudante = (caminho) => {
    const base = String(
        process.env.PUBLIC_API_BASE_URL || `http://localhost:${process.env.PORT || 8081}`
    ).replace(/\/$/, '')

    return `${base}/v1/bloom/estudante${caminho}`
}

// Função responsável por trocar URLs do armazenamento institucional por rotas públicas da API Estudante
const reescreverUrlArquivoInstitucional = (valor) => {
    if (typeof valor !== 'string' || !valor) return valor

    try {
        const url      = new URL(valor, 'http://localhost')
        const marcador = '/v1/bloom/instituicao/arquivos/'
        const indice   = url.pathname.lastIndexOf(marcador)

        if (indice < 0) return valor

        const nomeArquivo = decodeURIComponent(
            url.pathname.slice(indice + marcador.length)
        )

        // Evidências possuem uma rota própria, vinculada à denúncia e ao estudante
        if (
            !/^inst_\d+_[A-Za-z0-9._-]+$/.test(nomeArquivo) ||
            nomeArquivo.includes('_evidencia_') ||
            nomeArquivo.includes('..')
        ) {
            return valor
        }

        return montarUrlPublicaEstudante(
            `/arquivos/${encodeURIComponent(nomeArquivo)}`
        )
    } catch (error) {
        return valor
    }
}

// Função responsável por percorrer recursivamente o payload e reescrever URLs de mídias institucionais
const reescreverMidiasInstitucionais = (valor) => {
    if (Array.isArray(valor)) {
        return valor.map(reescreverMidiasInstitucionais)
    }

    if (valor && typeof valor === 'object') {
        return Object.fromEntries(
            Object.entries(valor).map(([chave, conteudo]) => [
                chave,
                reescreverMidiasInstitucionais(conteudo)
            ])
        )
    }

    return reescreverUrlArquivoInstitucional(valor)
}

// Função responsável por substituir URLs de evidências pela rota individual que valida a propriedade da denúncia
const reescreverUrlsEvidenciasDenuncia = (corpo, request) => {
    const denuncia = corpo && corpo.response && corpo.response.denuncia

    if (!denuncia || !Array.isArray(denuncia.evidencias)) return

    const idDenuncia = Number(denuncia.id || request.params.id)
    if (!Number.isSafeInteger(idDenuncia) || idDenuncia <= 0) return

    denuncia.evidencias = denuncia.evidencias.map((evidencia) => {
        const idEvidencia = Number(evidencia.id_evidencia || evidencia.id)

        if (!Number.isSafeInteger(idEvidencia) || idEvidencia <= 0) {
            return evidencia
        }

        return {
            ...evidencia,
            url: montarUrlPublicaEstudante(
                `/denuncias/${idDenuncia}/evidencias/${idEvidencia}`
            )
        }
    })
}

// ---| Funções de Encaminhamento e Proxy de Arquivos |---

// Função fábrica responsável por encaminhar requisições REST para a API de Instituição mantendo o envelope original
const encaminhar = (
    caminho,
    metodo = 'GET',
    obterDados = (request) => request.body,
    usarArquivos = false,
    transformarResposta = null,
    obterChaveIdempotencia = null
) => async (request, response) => {
    try {
        const chaveIdempotencia = typeof obterChaveIdempotencia === 'function'
            ? String(obterChaveIdempotencia(request) || '').trim()
            : ''

        if (obterChaveIdempotencia && (!chaveIdempotencia || chaveIdempotencia.length > 120 || !/^[A-Za-z0-9._:-]+$/.test(chaveIdempotencia))) {
            return enviarResposta(response, 'DADOS_INVALIDOS', {}, 'Envie um Idempotency-Key válido, com até 120 caracteres.') // 400
        }

        const resultado = await instituicaoService.requisitar(caminho(request), {
            metodo   : metodo,
            idAluno  : request.idAluno,
            query    : metodo === 'GET'
                ? removerIdentificadoresAluno(request.query)
                : undefined,
            dados    : removerIdentificadoresAluno(obterDados(request)),
            arquivos : usarArquivos ? (request.files?.arquivos || []) : undefined,
            idempotencyKey: chaveIdempotencia || undefined
        })

        const corpo = reescreverMidiasInstitucionais(resultado.body)

        if (typeof transformarResposta === 'function') {
            transformarResposta(corpo, request)
        }

        // Registra respostas de erro do gateway sem expor tokens ou chaves internas
        if (resultado.status >= 400) {
            console.warn('[Bloom][Estudante->Instituicao][RESPOSTA_GATEWAY]', {
                rota     : request.route?.path
                    ? `${request.baseUrl || ''}${request.route.path}`
                    : (request.baseUrl || 'rota_nao_identificada'),
                metodo   : request.method,
                status   : resultado.status,
                codigo   : corpo?.codigo || corpo?.error?.code || null,
                mensagem : corpo?.message || null
            })
        }

        return response.status(resultado.status).json(corpo) // Status dinâmico repassado do gateway
    } catch (error) {
        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 500
        }

        console.error('[Bloom][Estudante->Instituicao]', {
            rota     : request.route?.path
                ? `${request.baseUrl || ''}${request.route.path}`
                : (request.baseUrl || 'rota_nao_identificada'),
            metodo   : request.method,
            codigo   : error.code || null,
            mensagem : error.message || null
        })

        return enviarResposta(response, 'SERVICO_INSTITUICAO_INDISPONIVEL') // 503
    }
}

// Função responsável por encaminhar o download binário de uma imagem institucional pelo gateway privado
const obterArquivoInstitucionalEstudante = async (request, response) => {
    const nomeArquivo = String(request.params.nomeArquivo || '')

    if (
        !/^inst_\d+_[A-Za-z0-9._-]+$/.test(nomeArquivo) ||
        nomeArquivo.includes('_evidencia_') ||
        nomeArquivo.includes('..')
    ) {
        return enviarResposta(response, 'RECURSO_NAO_ENCONTRADO') // 404
    }

    try {
        const resultado = await instituicaoService.requisitarArquivo(
            `/arquivos/${encodeURIComponent(nomeArquivo)}`,
            { idAluno: request.idAluno }
        )

        if (!resultado.arquivo) {
            return response.status(resultado.status).json(resultado.body || {}) // Status dinâmico do gateway
        }

        response.status(resultado.status)
        response.setHeader('Content-Type', resultado.contentType)
        response.setHeader('Content-Length', resultado.contentLength)
        response.setHeader('Cache-Control', 'private, no-store')
        response.setHeader('X-Content-Type-Options', 'nosniff')

        return response.end(resultado.arquivo) // 200 (Stream/Buffer binário)
    } catch (error) {
        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 500
        }

        console.error('[Bloom][Estudante->Instituicao][arquivo]', {
            codigo   : error.code || null,
            mensagem : error.message || null
        })

        return enviarResposta(response, 'SERVICO_INSTITUICAO_INDISPONIVEL') // 503
    }
}

// Função responsável por encaminhar o download de evidência validando a propriedade da denúncia
const obterEvidenciaDenunciaEstudante = async (request, response) => {
    const idDenuncia  = Number(request.params.id)
    const idEvidencia = Number(request.params.idEvidencia)

    if (
        !Number.isSafeInteger(idDenuncia) || idDenuncia <= 0 ||
        !Number.isSafeInteger(idEvidencia) || idEvidencia <= 0
    ) {
        return enviarResposta(response, 'DADOS_INVALIDOS') // 400
    }

    try {
        const resultado = await instituicaoService.requisitarArquivo(
            `/denuncias/${idDenuncia}/evidencias/${idEvidencia}`,
            { idAluno: request.idAluno }
        )

        if (!resultado.arquivo) {
            return response.status(resultado.status).json(resultado.body || {}) // Status dinâmico do gateway
        }

        response.status(resultado.status)
        response.setHeader('Content-Type', resultado.contentType)
        response.setHeader('Content-Length', resultado.contentLength)
        response.setHeader('Cache-Control', 'private, no-store')
        response.setHeader('X-Content-Type-Options', 'nosniff')

        return response.end(resultado.arquivo) // 200 (Stream/Buffer binário)
    } catch (error) {
        if (error.code === 'CONFIGURACAO_AUSENTE') {
            return enviarResposta(response, 'CONFIGURACAO_AUSENTE') // 500
        }

        console.error('[Bloom][Estudante->Instituicao][evidencia]', {
            codigo   : error.code || null,
            mensagem : error.message || null
        })

        return enviarResposta(response, 'SERVICO_INSTITUICAO_INDISPONIVEL') // 503
    }
}

// ---| Export das Funções |---
module.exports = {
    // Instituições e Vínculos
    listarInstituicoes           : encaminhar(() => '/instituicoes'),
    buscarInstituicaoPorCodigo   : encaminhar((request) => `/instituicoes/codigo/${encodeURIComponent(request.params.codigo)}`),
    vincularEstudante            : encaminhar(() => '/vinculos', 'POST'),
    desvincularEstudante         : encaminhar((request) => `/vinculos/${request.params.id}`, 'DELETE'),
    obterContextoInstituicao     : encaminhar((request) => `/instituicoes/${request.params.id}/contexto`),
    atualizarPreferenciasVinculo : encaminhar((request) => `/instituicoes/${request.params.id}/preferencias`, 'PATCH'),

    // Estrutura Acadêmica e Aulas
    listarCursos                 : encaminhar(() => '/cursos'),
    listarTurmas                 : encaminhar(() => '/turmas'),
    listarGradeHoraria           : encaminhar(() => '/grade-horaria'),
    listarAulas                  : encaminhar(() => '/aulas'),
    obterAula                    : encaminhar((request) => `/aulas/${request.params.id}`),

    // Eventos
    listarEventos                : encaminhar(() => '/eventos'),
    obterEvento                  : encaminhar((request) => `/eventos/${request.params.id}`),
    participarEvento             : encaminhar((request) => `/eventos/${request.params.id}/participacao`, 'POST'),
    cancelarParticipacaoEvento   : encaminhar((request) => `/eventos/${request.params.id}/participacao`, 'DELETE'),

    // Feed e Interações
    listarFeed                   : encaminhar(() => '/feed'),
    obterPublicacao              : encaminhar((request) => `/feed/publicacoes/${request.params.id}`),
    registrarLeituraPublicacao   : encaminhar((request) => `/feed/publicacoes/${request.params.id}/visualizacao`, 'POST'),
    listarInteracoes             : encaminhar((request) => `/feed/publicacoes/${request.params.id}/interacoes`),
    curtirPublicacao             : encaminhar((request) => `/feed/publicacoes/${request.params.id}/curtida`, 'POST'),
    descurtirPublicacao          : encaminhar((request) => `/feed/publicacoes/${request.params.id}/curtida`, 'DELETE'),
    criarComentario              : encaminhar((request) => `/feed/publicacoes/${request.params.id}/comentarios`, 'POST'),
    criarPergunta                : encaminhar((request) => `/feed/publicacoes/${request.params.id}/perguntas`, 'POST'),
    listarMinhasPerguntas        : encaminhar((request) => `/feed/publicacoes/${request.params.id}/minhas-perguntas`),
    curtirComentario             : encaminhar((request) => `/feed/comentarios/${request.params.id}/curtida`, 'POST'),
    descurtirComentario          : encaminhar((request) => `/feed/comentarios/${request.params.id}/curtida`, 'DELETE'),
    responderComentario          : encaminhar((request) => `/feed/comentarios/${request.params.id}/respostas`, 'POST'),
    removerComentario            : encaminhar((request) => `/feed/comentarios/${request.params.id}`, 'DELETE'),

    // Redes de Apoio
    listarRedesApoio             : encaminhar(() => '/redes-apoio'),
    obterRedeApoio               : encaminhar((request) => `/redes-apoio/${request.params.id}`),
    avaliarRedeApoio             : encaminhar((request) => `/redes-apoio/${request.params.id}/avaliacoes`, 'POST'),
    obterMinhaAvaliacaoRede      : encaminhar((request) => `/redes-apoio/${request.params.id}/minha-avaliacao`),

    // Denúncias
    listarCatalogosDenuncia      : encaminhar(() => '/denuncias/catalogos'),
    criarDenuncia                : encaminhar(() => '/denuncias', 'POST', (request) => request.body, true),
    listarDenuncias              : encaminhar(() => '/denuncias'),
    obterDenuncia                : encaminhar(
        (request) => `/denuncias/${request.params.id}`,
        'GET',
        undefined,
        false,
        reescreverUrlsEvidenciasDenuncia
    ),
    identificarDenuncia          : encaminhar((request) => `/denuncias/${request.params.id}/identificar`, 'PATCH'),
    encerrarDenuncia             : encaminhar((request) => `/denuncias/${request.params.id}/encerrar`, 'PATCH'),
    listarMensagensDenuncia      : encaminhar((request) => `/denuncias/${request.params.id}/mensagens`),
    enviarMensagemDenuncia       : encaminhar((request) => `/denuncias/${request.params.id}/mensagens`, 'POST'),

    // Proxies de Arquivos Privados
    obterArquivoInstitucionalEstudante,
    obterEvidenciaDenunciaEstudante
}