/*****************************************************************************
 * Objective  : Arquivo responsável por executar stored procedures do banco de dados MySQL de forma segura e extrair o primeiro registro retornado no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const knex = require('../model/database_config/knexConfig')

// ---| Funções de Execução de Stored Procedures |---

// Função responsável por validar o nome da procedure, executar a chamada parametrizada no Knex e retornar a primeira linha encontrada
const executarProcedure = async (nome, parametros = []) => {
    if (!/^sp_[a-z0-9_]+$/i.test(nome)) {
        throw new Error('Nome de procedure invalido')
    }

    const placeholders = parametros.map(() => '?').join(', ')
    const retorno      = await knex.raw(`CALL ${nome}(${placeholders})`, parametros)

    // Função auxiliar recursiva para localizar o array de registros dentro do retorno bruto do driver MySQL
    const procurarLinhas = (valor) => {
        if (!Array.isArray(valor)) return null

        if (
            valor.length > 0
            && valor.every((item) => item && typeof item === 'object' && !Array.isArray(item) && !Buffer.isBuffer(item))
        ) {
            return valor
        }

        for (const item of valor) {
            const resultado = procurarLinhas(item)
            if (resultado) return resultado
        }

        return null
    }

    const linhas = procurarLinhas(retorno)

    return linhas ? linhas[0] || null : null
}

// ---| Export das Funções |---
module.exports = {
    executarProcedure
}