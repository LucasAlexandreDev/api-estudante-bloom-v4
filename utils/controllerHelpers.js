/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar funções utilitárias de resposta HTTP, validação de IDs e formatação de dados do estudante no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs e Configurações |---
const { enviarResposta, enviarErroInterno } = require('../config/configMessages')
const alunoDAO                              = require('../model/DAO/perfil/alunoDAO')

// ---| Funções Auxiliares de Erro e Validação |---

// Função responsável por delegar o tratamento padronizado de erros internos da requisição
const tratarErro = (response, error, contexto) => enviarErroInterno(response, error, contexto)

// Função responsável por validar se o identificador informado é um número inteiro positivo
const idValido = (valor) => Number.isInteger(Number(valor)) && Number(valor) > 0

// ---| Funções de Formatação e Montagem de Perfil do Estudante |---

// Função responsável por normalizar os campos do perfil do estudante para o padrão de resposta da API
const formatarAluno = (perfil) => {
    if (!perfil) return null

    return {
        id_aluno               : Number(perfil.id_aluno),
        id_usuario             : Number(perfil.id_usuario),
        nome                   : perfil.nome_usuario,
        email                  : perfil.email,
        data_de_cadastro       : perfil.data_de_cadastro,
        foto_de_perfil         : perfil.foto_de_perfil,
        url_banner             : perfil.url_banner,
        apelido                : perfil.apelido,
        sequencia_atual_login  : Number(perfil.sequencia_atual_login || 0),
        melhor_sequencia_login : Number(perfil.melhor_sequencia_login || 0),
        nome_capivara          : perfil.nome_capivara,
        telefone               : perfil.telefone,
        total_de_registros     : Number(perfil.total_de_registros || 0),
        biografia              : perfil.biografia,
        ultimo_login           : perfil.ultimo_login,
        titulo_atual           : perfil.titulo_atual,
        icone_titulo           : perfil.icone_titulo
    }
}

// Função responsável por buscar o perfil atualizado do estudante e combiná-lo com os dados da resposta
const montarRespostaAluno = async (idAluno, dados = {}) => {
    const perfil = await alunoDAO.buscarPorId(idAluno)

    if (!perfil) {
        const error = new Error('Perfil do estudante nao encontrado para montar a resposta')
        error.code  = 'PERFIL_NAO_CADASTRADO'
        throw error
    }

    return {
        aluno: formatarAluno(perfil),
        ...dados
    }
}

// ---| Funções Auxiliares de Sanitização e Conversão de Objetos |---

// Função responsável por remover campos internos ou sensíveis de um objeto ou lista de registros
const removerCampos = (registro, campos = []) => {
    if (Array.isArray(registro)) return registro.map((item) => removerCampos(item, campos))
    if (!registro || typeof registro !== 'object') return registro

    const resultado = { ...registro }

    for (const campo of campos) {
        delete resultado[campo]
    }

    return resultado
}

// Função responsável por converter campos numéricos (0 ou 1) em valores booleanos em um objeto ou lista
const converterBooleans = (registro, campos = []) => {
    if (Array.isArray(registro)) return registro.map((item) => converterBooleans(item, campos))
    if (!registro || typeof registro !== 'object') return registro

    const resultado = { ...registro }

    for (const campo of campos) {
        if (resultado[campo] !== undefined && resultado[campo] !== null) {
            resultado[campo] = Boolean(Number(resultado[campo]))
        }
    }

    return resultado
}

// ---| Export das Funções |---
module.exports = {
    enviarResposta,
    tratarErro,
    idValido,
    formatarAluno,
    montarRespostaAluno,
    removerCampos,
    converterBooleans
}