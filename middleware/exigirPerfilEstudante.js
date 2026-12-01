/*****************************************************************************
 * Objective  : Arquivo responsável por validar o perfil de estudante e inicializar seus registros padrão
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                                  = require('../model/database_config/knexConfig')
const { enviarResposta, enviarErroInterno } = require('../config/configMessages')

// ---| Middleware de Autorização e Inicialização do Perfil Estudante |---

// Função middleware responsável por autorizar apenas perfis de estudante e garantir registros base de gamificação e preferências
const exigirPerfilEstudante = async (request, response, next) => {
    const perfil = String(request.usuarioAutenticado && request.usuarioAutenticado.tipo_perfil || '').trim().toLowerCase()

    // Garante que apenas usuários com perfil de aluno ou estudante acessem a rota
    if (perfil !== 'aluno' && perfil !== 'estudante') {
        return enviarResposta(response, 'PERFIL_NAO_AUTORIZADO') // 403
    }

    const idAluno = Number(request.usuarioAutenticado && request.usuarioAutenticado.id_aluno)

    // Valida se o identificador do estudante está devidamente vinculado à sessão
    if (!Number.isInteger(idAluno) || idAluno <= 0) {
        return enviarResposta(response, 'PERFIL_NAO_CADASTRADO') // 404
    }

    try {
        // Inicializa de forma idempotente os registros obrigatórios do estudante caso ainda não existam
        await knex('tbl_gamificacao_aluno')
            .insert({ id_aluno: idAluno, xp_total: 0, nivel: 1 })
            .onConflict('id_aluno')
            .ignore()

        await knex('tbl_preferencia_aluno')
            .insert({ id_aluno: idAluno })
            .onConflict('id_aluno')
            .ignore()

        request.idAluno = idAluno

        return next()
    } catch (error) {
        return enviarErroInterno(response, error, 'inicializar_perfil_estudante') // 500
    }
}

// ---| Export das Funções |---
module.exports = exigirPerfilEstudante