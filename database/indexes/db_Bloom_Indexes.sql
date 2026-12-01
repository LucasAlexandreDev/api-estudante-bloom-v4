-- ============================================================================
-- BLOOM | INDEXES CONSOLIDADOS - AUTENTICACAO + ESTUDANTE + INSTITUICAO
-- Banco: db_senai_bloom
-- Compatibilidade pretendida: MySQL 8.0.16 ou superior
--
-- OBJETIVO
-- 1. Complementar os indices de PRIMARY KEY, UNIQUE e FOREIGN KEY do CREATE.
-- 2. Acelerar consultas frequentes de historicos, diario, tarefas e notificacoes.
-- 3. Melhorar listagens institucionais, grades, eventos e comunicados.
-- 4. Otimizar consultas de participacao, leitura, codigos de turma e denuncias.
--
-- IMPORTANTE
-- - Execute este arquivo depois de db_Bloom_Creates.sql.
-- - Os indices UNIQUE e os indices ja declarados no CREATE nao sao repetidos.
-- - O script pode ser executado novamente: verifica se cada nome de indice ja existe.
-- - Indices adicionais aumentam o custo de INSERT, UPDATE e DELETE; por isso,
--   foram priorizados os filtros, relacionamentos e ordenacoes usados pela API.
-- - O arquivo nao remove tabelas, dados ou indices existentes.
-- ============================================================================

USE db_senai_bloom;

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_criar_indice_se_ausente$$

CREATE PROCEDURE sp_criar_indice_se_ausente(
    IN p_nome_indice VARCHAR(64),
    IN p_nome_tabela VARCHAR(64),
    IN p_colunas VARCHAR(500)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.statistics
        WHERE table_schema = DATABASE()
          AND table_name = p_nome_tabela
          AND index_name = p_nome_indice
    ) THEN
        SET @sql_indice = CONCAT(
            'CREATE INDEX `', REPLACE(p_nome_indice, '`', ''), '` ON `',
            REPLACE(p_nome_tabela, '`', ''), '` (', p_colunas, ')'
        );

        PREPARE stmt_indice FROM @sql_indice;
        EXECUTE stmt_indice;
        DEALLOCATE PREPARE stmt_indice;
    END IF;
END$$

-- ============================================================================
-- 1. GAMIFICACAO E HISTORICOS DO ESTUDANTE
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_historico_xp_aluno_data',
    'tbl_historico_xp',
    'id_aluno, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_historico_acao_aluno_codigo_data',
    'tbl_historico_acao_aluno',
    'id_aluno, codigo_acao, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_regra_conquista_acao_ativa',
    'tbl_regra_conquista',
    'codigo_acao, ativa'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_historico_pomodoro_aluno_tarefa_data',
    'tbl_historico_pomodoro',
    'id_aluno, id_tarefa, data_hora'
)$$

-- ============================================================================
-- 2. ROTINA DO ESTUDANTE: COMPROMISSOS, TAREFAS E DIARIO
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_est_compromisso_aluno_data',
    'tbl_compromisso',
    'id_aluno, data_e_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_etapa_compromisso_concluida',
    'tbl_etapa_tarefa',
    'id_compromisso, concluida'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_tarefa_aluno_status',
    'tbl_tarefa',
    'id_aluno, id_status_tarefa'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_pomodoro_tarefa_config',
    'tbl_pomodoro_tarefa',
    'id_tarefa, id_pomodoro'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_diario_aluno_data',
    'tbl_diario',
    'id_aluno, data_hora_registro'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_foto_diario_diario_foto',
    'tbl_foto_diario',
    'id_diario, id_foto'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_favorita_aluno_musica',
    'tbl_aluno_musica_favorita',
    'id_aluno, id_musica'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_anotacao_aluno_atualizacao',
    'tbl_anotacao',
    'id_aluno, ultima_atualizacao'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_aluno_exercicio_aluno_data',
    'tbl_aluno_exercicio',
    'id_aluno, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_peca_capivara_conjunto_categoria',
    'tbl_peca_capivara',
    'id_conjunto_capivara, id_categoria_peca'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_notificacao_aluno_data',
    'tbl_notificacao',
    'id_aluno, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_est_notificacao_aluno_lida_data',
    'tbl_notificacao',
    'id_aluno, lida, data_hora'
)$$

-- ============================================================================
-- 3. CADASTROS E ESTRUTURA DA INSTITUICAO
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_cidade_estado_nome',
    'tbl_cidade',
    'id_estado, nome'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_funcionario_instituicao_ativo',
    'tbl_funcionario_instituicao',
    'id_instituicao, ativo, id_funcionario'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_curso_instituicao_tipo',
    'tbl_curso',
    'id_instituicao, id_tipo_curso'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_materia_instituicao_nome_ativa',
    'tbl_materia',
    'id_instituicao, nome, ativa'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_materia_curso_curso_materia',
    'tbl_materia_curso',
    'id_curso, id_materia'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_turma_curso_nome_ativa',
    'tbl_turma',
    'id_curso, nome, ativa'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_sala_instituicao_nome_ativa',
    'tbl_sala',
    'id_instituicao, nome, ativa'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_materia_turma_turma_horario',
    'tbl_materia_turma',
    'id_turma, horario_inicio, horario_fim'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_dia_materia_grade',
    'tbl_dia_materia',
    'id_materia_turma, id_dia_semana'
)$$

-- ============================================================================
-- 4. EVENTOS, COMUNICADOS E INTERACOES
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_evento_instituicao_data_hora',
    'tbl_evento',
    'id_instituicao, data_evento, horario_inicio'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_comunicado_instituicao_data_hora',
    'tbl_comunicado',
    'id_instituicao, data_comunicado, horario_inicio'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_rede_apoio_categoria_nome',
    'tbl_rede_de_apoio',
    'id_categoria_rede_apoio, nome'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_instituicao_rede_apoio_ativa',
    'tbl_instituicao_rede_apoio',
    'id_instituicao, ativa, id_rede_de_apoio'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_comentario_comunicado_data',
    'tbl_comentario',
    'id_comunicado, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_comentario_pai_data',
    'tbl_comentario',
    'id_comentario_pai, data_hora'
)$$

-- ============================================================================
-- 5. DENUNCIAS E CHAT DE ACOLHIMENTO
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_denuncia_instituicao_data',
    'tbl_denuncia',
    'id_instituicao, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_historico_denuncia_data',
    'tbl_historico_status_denuncia',
    'id_denuncia, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_chat_mensagem_data',
    'tbl_mensagem_chat',
    'id_chat_anonimo, data_hora'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_auditoria_denuncia_data',
    'tbl_auditoria_denuncia',
    'id_denuncia, criado_em'
)$$

-- ============================================================================
-- 6. VINCULOS, PARTICIPACOES E LEITURAS
-- ============================================================================

CALL sp_criar_indice_se_ausente(
    'idx_turma_codigo_ativo_expira',
    'tbl_turma_codigo_acesso',
    'id_turma, ativo, expira_em, criado_em'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_evento_participacao_aluno_status',
    'tbl_evento_participacao',
    'id_aluno, status, id_evento'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_evento_turma_turma_evento',
    'tbl_evento_turma',
    'id_turma, id_evento'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_comunicado_leitura_aluno',
    'tbl_comunicado_leitura',
    'id_aluno, id_comunicado'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_comunicado_sala_sala',
    'tbl_comunicado_sala',
    'id_sala, id_comunicado'
)$$

CALL sp_criar_indice_se_ausente(
    'idx_matricula_tarefa_matricula_data',
    'tbl_matricula_tarefa',
    'id_matricula, data_referencia'
)$$

-- ============================================================================
-- FIM | TOTAL: 41 INDICES SECUNDARIOS COMPLEMENTARES
-- ============================================================================

DROP PROCEDURE sp_criar_indice_se_ausente$$

DELIMITER ;
