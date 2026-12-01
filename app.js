/*****************************************************************************
 * Objective  : Arquivo responsável por configurar, registrar middlewares, rotas, documentação e inicializar o servidor da API de Estudante Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 4.0
*****************************************************************************/

// ---| Carregamento de Variáveis de Ambiente |---
require('dotenv').config()

// ---| Import dos Arquivos, Bibliotecas e Rotas |---
const express                               = require('express')
const cors                                  = require('cors')
const helmet                                = require('helmet')
const swaggerUi                             = require('swagger-ui-express')
const yaml                                  = require('yaml')
const fs                                    = require('fs')
const path                                  = require('path')
const { rateLimit }                         = require('express-rate-limit')
const estudanteRouter                       = require('./routes/estudante.router')
const { enviarResposta, enviarErroInterno } = require('./config/configMessages')

// ---| Inicialização e Configurações Base da Aplicação |---
const app     = express()
const porta   = Number(process.env.PORT || 8081)
const origens = String(process.env.CORS_ORIGINS || '*')
    .split(',')
    .map((origem) => origem.trim())
    .filter(Boolean)

const corsOptions = {
    origin         : origens.includes('*') ? '*' : origens,
    methods        : ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders : ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Platform', 'X-Bloom-Diario-Token'],
    credentials    : false,
    maxAge         : 600
}

// ---| Middlewares de Segurança, Proxy, Logs e Parser JSON |---

app.disable('x-powered-by')

// Ativa proxy confiável somente quando a hospedagem estiver atrás de proxy reverso
const saltosProxy = Number(process.env.TRUST_PROXY_HOPS || 0)
if (Number.isInteger(saltosProxy) && saltosProxy > 0) {
    app.set('trust proxy', saltosProxy)
}

app.use(helmet())
app.use(cors(corsOptions))

// Registra requisições e respostas HTTP no console durante o ambiente de desenvolvimento
if (process.env.NODE_ENV !== 'production') {
    app.use((request, response, next) => {
        const inicio = Date.now()

        response.on('finish', () => {
            const registro = {
                metodo    : request.method,
                rota      : request.route?.path ? `${request.baseUrl || ''}${request.route.path}` : (request.baseUrl || 'rota_nao_identificada'),
                status    : response.statusCode,
                duracaoMs : Date.now() - inicio
            }

            if (response.statusCode >= 500) {
                console.error('[Bloom][API-Estudante][HTTP]', registro)
            } else if (response.statusCode >= 400) {
                console.warn('[Bloom][API-Estudante][HTTP]', registro)
            } else {
                console.log('[Bloom][API-Estudante][HTTP]', registro)
            }
        })

        next()
    })
}

app.use(express.json({
    limit  : '2mb',
    strict : true
}))

// ---| Rotas de Status e Verificação de Saúde (Health Checks) |---

// Rota raiz responsável por informar o status ativo e metadados da API
app.get('/', (request, response) => enviarResposta(response, 'API_ATIVA', {
    nome         : 'API de Estudante Bloom',
    versao       : '4.1.0',
    status       : 'online',
    prefixo      : '/v1/bloom/estudante',
    documentacao : '/docs'
}))

// Rota de verificação básica de disponibilidade (Liveness)
app.get('/health/live', (request, response) => enviarResposta(response, 'API_ATIVA', {
    verificacao: 'liveness'
}))

// Rota de verificação completa de dependências críticas da API (Readiness)
app.get('/health/ready', async (request, response) => {
    const segredoValido = (valor) => {
        const segredo = String(valor || '').trim()
        return segredo.length >= 32 && !segredo.startsWith('COLOCAR_')
    }

    const dependencias = {
        mysql                                    : false,
        autenticacao_url_configurada             : Boolean(process.env.AUTH_API_BASE_URL),
        instituicao_url_configurada              : Boolean(process.env.INSTITUICAO_API_BASE_URL),
        chave_estudante_instituicao_configurada  : segredoValido(process.env.INSTITUICAO_API_SERVICE_KEY),
        chave_indicadores_configurada            : segredoValido(process.env.INTEGRACAO_INSTITUICAO_TOKEN),
        azure_configurado                        : Boolean(process.env.AZURE_STORAGE_CONNECTION_STRING),
        migracao_diario_v4_aplicada              : false,
        jwt_diario_secret_configurado            : String(process.env.JWT_DIARIO_SECRET || '').length >= 32,
        biometria_estrutura_aplicada             : false
    }

    try {
        const knex = require('./model/database_config/knexConfig')
        await knex.raw('SELECT 1')
        dependencias.mysql = true

        const colunasDiarioV4 = await knex('information_schema.columns')
            .select('table_name', 'column_name')
            .where('table_schema', process.env.DB_NAME || 'db_senai_bloom')
            .whereIn('table_name', ['tbl_diario', 'vw_diarios_estudante'])
            .whereIn('column_name', ['nome_marca_pagina', 'id_instituicao'])
        const colunasObrigatorias = new Set(colunasDiarioV4.map((coluna) => `${coluna.table_name}.${coluna.column_name}`))
        dependencias.migracao_diario_v4_aplicada = [
            'tbl_diario.nome_marca_pagina',
            'tbl_diario.id_instituicao',
            'vw_diarios_estudante.nome_marca_pagina',
            'vw_diarios_estudante.id_instituicao'
        ].every((coluna) => colunasObrigatorias.has(coluna))

        const tabelasBiometria = await knex('information_schema.tables')
            .select('table_name')
            .where('table_schema', process.env.DB_NAME || 'db_senai_bloom')
            .whereIn('table_name', ['tbl_dispositivo_biometrico', 'tbl_desafio_biometrico', 'tbl_sessao_biometrica'])
        const tabelasPresentes = new Set(tabelasBiometria.map((tabela) => tabela.table_name))
        dependencias.biometria_estrutura_aplicada = [
            'tbl_dispositivo_biometrico', 'tbl_desafio_biometrico', 'tbl_sessao_biometrica'
        ].every((tabela) => tabelasPresentes.has(tabela))
    } catch (error) {
        // O estado detalhado é retornado sem expor mensagem, host ou credenciais
    }

    const pronto = dependencias.mysql
        && dependencias.autenticacao_url_configurada
        && dependencias.instituicao_url_configurada
        && dependencias.chave_estudante_instituicao_configurada
        && dependencias.migracao_diario_v4_aplicada
        && dependencias.jwt_diario_secret_configurado
        && dependencias.biometria_estrutura_aplicada

    return response.status(pronto ? 200 : 503).json({
        status      : pronto,
        status_code : pronto ? 200 : 503,
        response    : { dependencias }
    })
})

// ---| Rotas de Documentação OpenAPI / Swagger |---

// Rota responsável por servir o arquivo bruto da especificação OpenAPI YAML
app.get('/docs/openapi.yaml', (request, response) => {
    response.type('text/yaml').send(fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8'))
})

const openapi = yaml.parse(fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8'))

app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
    explorer        : true,
    customSiteTitle : 'Bloom | API de Estudante',
    swaggerOptions  : {
        persistAuthorization: false
    }
}))

// ---| Limite de Requisições e Rotas Principais da API |---

const limite = rateLimit({
    windowMs        : 15 * 60 * 1000,
    limit: Math.min(10000, Math.max(300, Math.floor(Number(process.env.BLOOM_RATE_LIMIT_MAX)) || 2000)),
    standardHeaders : 'draft-7',
    legacyHeaders   : false,
    handler         : (request, response) => enviarResposta(response, 'LIMITE_TENTATIVAS')
})

app.use('/v1/bloom/estudante', limite, estudanteRouter)

// ---| Middlewares de Tratamento de Rotas Inexistentes e Erros Globais |---

// Middleware responsável por capturar requisições para rotas não mapeadas
app.use((request, response) => enviarResposta(response, 'ROTA_NAO_ENCONTRADA'))

// Middleware global responsável por interceptar erros de parser JSON, limite de payload e falhas internas
app.use((error, request, response, next) => {
    if (response.headersSent) return next(error)
    if (error?.type === 'entity.parse.failed') return enviarResposta(response, 'JSON_INVALIDO')
    if (error?.type === 'entity.too.large') return enviarResposta(response, 'CORPO_MUITO_GRANDE')

    return enviarErroInterno(response, error, 'middleware_global')
})

// ---| Inicialização e Encerramento Gracioso do Servidor HTTP |---
let servidor = null

if (require.main === module) {
    servidor = app.listen(porta, () => {
        console.log(`[Bloom] API do Estudante aguardando requisicoes na porta ${porta}.`)
    })

    const encerrar = async () => {
        if (servidor) servidor.close()

        try {
            await require('./model/database_config/knexConfig').destroy()
        } catch (error) {}

        process.exit(0)
    }

    process.on('SIGINT',  encerrar)
    process.on('SIGTERM', encerrar)
}

// ---| Export da Aplicação Express |---
module.exports = app