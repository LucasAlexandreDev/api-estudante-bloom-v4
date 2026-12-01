/*****************************************************************************
 * Objective  : Consultar dispositivos biometricos que controlam a protecao do Diario
 * Version    : 4.1.0
*****************************************************************************/

const knex = require('../../database_config/knexConfig')

// Confirma se o aluno habilitou a protecao do Diario em pelo menos um dispositivo ativo
const existeProtecaoDiarioAtiva = async (idUsuario) => {
    const dispositivo = await knex('tbl_dispositivo_biometrico')
        .select('uuid')
        .where({
            id_usuario       : idUsuario,
            status           : 'ativo',
            diario_habilitado: 1
        })
        .whereNull('revogado_em')
        .first()

    return Boolean(dispositivo)
}

// Confirma se a autorizacao foi emitida por um dispositivo proprio, ativo e habilitado para o Diario
const validarDispositivoDiario = async (idUsuario, idDispositivo) => {
    const dispositivo = await knex('tbl_dispositivo_biometrico')
        .select('uuid')
        .where({
            uuid             : idDispositivo,
            id_usuario       : idUsuario,
            status           : 'ativo',
            diario_habilitado: 1
        })
        .whereNull('revogado_em')
        .first()

    return Boolean(dispositivo)
}

module.exports = {
    existeProtecaoDiarioAtiva,
    validarDispositivoDiario
}
