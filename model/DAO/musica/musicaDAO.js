/*****************************************************************************
 * Objective  : Arquivo responsável pela consulta e persistência de músicas, categorias e favoritos do estudante
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Serviços |---
const knex                  = require('../../database_config/knexConfig')
const { executarProcedure } = require('../../../utils/sqlProcedures')

// ---| Funções de Consulta de Favoritas e Catálogo de Músicas |---

// Função responsável por listar todas as músicas favoritas do estudante ordenadas pelo favorito mais recente
const listarFavoritas = async (idAluno) => knex('vw_musicas_favoritas_estudante')
    .where({ id_aluno: idAluno })
    .orderBy('id_favorito', 'desc')

// Função responsável por buscar músicas favoritas compatíveis com a página do catálogo (por termo textual ou categoria)
const listarFavoritasParaCatalogo = (idAluno, idCategoriaMusica, termo) => {
    let consulta = knex('vw_musicas_favoritas_estudante')
        .where({ id_aluno: idAluno })
        .orderBy('id_favorito', 'desc')

    // Na pesquisa textual, considera título, artista ou álbum sem restringir categoria
    if (termo) {
        const pesquisa = `%${termo}%`

        consulta = consulta.where((consultaInterna) => {
            consultaInterna
                .where('titulo', 'like', pesquisa)
                .orWhere('artista', 'like', pesquisa)
                .orWhere('album', 'like', pesquisa)
        })
    } else if (idCategoriaMusica) {
        // Na busca por categoria, considera apenas favoritos daquela categoria
        consulta = consulta.where({ id_categoria_musica: idCategoriaMusica })
    }

    return consulta
}

// Função responsável por consultar uma categoria de música cadastrada no catálogo do Bloom
const buscarCategoria = async (idCategoriaMusica) => knex('tbl_categoria_musica')
    .select('id', 'nome')
    .where({ id: idCategoriaMusica })
    .first()

// ---| Funções de Persistência de Metadados de Músicas |---

// Função responsável por buscar uma música da Jamendo já registrada para o estudante
const buscarMusica = async (idAluno, idJamendo) => knex('tbl_musica')
    .where({
        id_aluno   : idAluno,
        id_jamendo : idJamendo
    })
    .first()

// Função responsável por registrar os metadados de uma nova música no banco do Bloom
const criarMusica = async (dados) => {
    const [id] = await knex('tbl_musica').insert(dados)
    return id
}

// Função responsável por atualizar os metadados de uma música pertencente ao estudante
const atualizarMusica = async (idAluno, idMusica, dados) => knex('tbl_musica')
    .where({
        id       : idMusica,
        id_aluno : idAluno
    })
    .update(dados)

// ---| Funções de Gerenciamento de Favoritos (Consulta e Stored Procedures) |---

// Função responsável por verificar se a música já está na lista de favoritos do estudante
const buscarFavorita = async (idAluno, idMusica) => knex('tbl_aluno_musica_favorita')
    .where({
        id_aluno  : idAluno,
        id_musica : idMusica
    })
    .first()

// Função responsável por favoritar uma música para o estudante via stored procedure
const favoritar = async (idAluno, idMusica) => executarProcedure(
    'sp_favoritar_musica',
    [idAluno, idMusica]
)

// Função responsável por remover uma música dos favoritos do estudante via stored procedure
const removerFavorita = async (idAluno, idMusica) => executarProcedure(
    'sp_remover_musica_favorita',
    [idAluno, idMusica]
)

// ---| Export das Funções |---
module.exports = {
    listarFavoritas,
    listarFavoritasParaCatalogo,
    buscarCategoria,
    buscarMusica,
    criarMusica,
    atualizarMusica,
    buscarFavorita,
    favoritar,
    removerFavorita
}