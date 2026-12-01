-- ============================================================================
-- BLOOM | TRIGGERS CONSOLIDADAS
-- Banco de dados: db_senai_bloom
-- Compatibilidade prevista: MySQL 8.0+
--
-- OBJETIVO
-- 1. Garantir que somente usuarios com perfil Administrador sejam vinculados
--    a uma instituicao pela tabela tbl_administrador_instituicao.
-- 2. Garantir que o cargo do vinculo seja administrativo e esteja ativo.
-- 3. Impedir que um usuario vinculado como administrador perca esse perfil
--    enquanto o registro de associacao existir.
--
-- OBSERVACOES
-- - A API tambem deve validar autenticacao, autorizacao e os dados enviados.
-- - A restricao de um vinculo por usuario tambem e protegida pela chave UNIQUE
--   uq_administrador_instituicao_usuario declarada no CREATE.
-- - As regras transacionais de XP, diario, denuncias, chat, comunicados e
--   demais operacoes continuam nas PROCEDURES para evitar efeitos duplicados.
-- - Nao foram criados triggers artificiais para duplicar regras das PROCEDURES.
--
-- ORDEM DE EXECUCAO
-- 1. db_Bloom_Creates.sql
-- 2. db_Bloom_Inserts.sql
-- 3. db_Bloom_Functions.sql
-- 4. db_Bloom_Indexes.sql
-- 5. db_Bloom_Procedures.sql
-- 6. db_Bloom_Triggers.sql (este arquivo)
-- 7. db_Bloom_Views.sql
-- ============================================================================

USE db_senai_bloom;

-- Permite executar este arquivo novamente sem acumular triggers duplicados.
DROP TRIGGER IF EXISTS trg_adm_inst_bi_validar_perfil;
DROP TRIGGER IF EXISTS trg_adm_inst_bu_validar_perfil;
DROP TRIGGER IF EXISTS trg_usuario_bu_impedir_perda_perfil_adm;

DELIMITER $$

-- ============================================================================
-- 1. VINCULO DO ADMINISTRADOR | VALIDACAO ANTES DA INSERCAO
-- Somente usuario com perfil Administrador e cargo administrativo ativo.
-- ============================================================================
CREATE TRIGGER trg_adm_inst_bi_validar_perfil
BEFORE INSERT ON tbl_administrador_instituicao
FOR EACH ROW
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM tbl_usuario AS usuario
          INNER JOIN tbl_tipo_perfil AS perfil
            ON perfil.id = usuario.id_tipo_perfil
         WHERE usuario.id = NEW.id_usuario
           AND (
                LOWER(TRIM(perfil.nome)) = 'administrador'
                OR LOWER(TRIM(COALESCE(perfil.codigo, ''))) = 'administrador'
           )
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Somente usuarios com perfil Administrador podem ser vinculados a uma instituicao';
    END IF;

    IF NEW.id_cargo IS NULL OR NOT EXISTS (
        SELECT 1
          FROM tbl_cargo AS cargo
         WHERE cargo.id = NEW.id_cargo
           AND cargo.categoria = 'administrativo'
           AND cargo.ativo = 1
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'O vinculo do administrador exige um cargo administrativo ativo';
    END IF;
END$$

-- ============================================================================
-- 2. VINCULO DO ADMINISTRADOR | VALIDACAO ANTES DA ATUALIZACAO
-- Impede que uma atualizacao troque o usuario por perfil incorreto ou associe
-- um cargo de funcionario/inativo ao registro administrativo.
-- ============================================================================
CREATE TRIGGER trg_adm_inst_bu_validar_perfil
BEFORE UPDATE ON tbl_administrador_instituicao
FOR EACH ROW
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM tbl_usuario AS usuario
          INNER JOIN tbl_tipo_perfil AS perfil
            ON perfil.id = usuario.id_tipo_perfil
         WHERE usuario.id = NEW.id_usuario
           AND (
                LOWER(TRIM(perfil.nome)) = 'administrador'
                OR LOWER(TRIM(COALESCE(perfil.codigo, ''))) = 'administrador'
           )
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'A associacao deve pertencer a um usuario com perfil Administrador';
    END IF;

    IF NEW.id_cargo IS NULL OR NOT EXISTS (
        SELECT 1
          FROM tbl_cargo AS cargo
         WHERE cargo.id = NEW.id_cargo
           AND cargo.categoria = 'administrativo'
           AND cargo.ativo = 1
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'O vinculo do administrador exige um cargo administrativo ativo';
    END IF;
END$$

-- ============================================================================
-- 3. USUARIO | IMPEDIR PERDA DO PERFIL ADMINISTRADOR
-- Enquanto houver registro em tbl_administrador_instituicao, o usuario nao
-- pode ser convertido para Aluno ou Funcionario.
-- ============================================================================
CREATE TRIGGER trg_usuario_bu_impedir_perda_perfil_adm
BEFORE UPDATE ON tbl_usuario
FOR EACH ROW
BEGIN
    IF EXISTS (
        SELECT 1
          FROM tbl_administrador_instituicao AS vinculo
         WHERE vinculo.id_usuario = OLD.id
    )
    AND NOT EXISTS (
        SELECT 1
          FROM tbl_tipo_perfil AS perfil
         WHERE perfil.id = NEW.id_tipo_perfil
           AND (
                LOWER(TRIM(perfil.nome)) = 'administrador'
                OR LOWER(TRIM(COALESCE(perfil.codigo, ''))) = 'administrador'
           )
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'O usuario possui uma instituicao vinculada e nao pode perder o perfil Administrador';
    END IF;
END$$

DELIMITER ;

-- ============================================================================
-- CONFERENCIA DOS TRIGGERS DESTE ARQUIVO
-- O resultado esperado e de tres registros.
-- ============================================================================
SELECT
    TRIGGER_NAME,
    EVENT_MANIPULATION,
    EVENT_OBJECT_TABLE,
    ACTION_TIMING
FROM information_schema.TRIGGERS
WHERE TRIGGER_SCHEMA = DATABASE()
  AND TRIGGER_NAME IN (
      'trg_adm_inst_bi_validar_perfil',
      'trg_adm_inst_bu_validar_perfil',
      'trg_usuario_bu_impedir_perda_perfil_adm'
  )
ORDER BY TRIGGER_NAME;

-- ============================================================================
-- FIM DO ARQUIVO
-- ============================================================================
