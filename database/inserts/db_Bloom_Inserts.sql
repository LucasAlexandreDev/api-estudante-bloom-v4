-- ============================================================================
-- BLOOM | INSERTS CONSOLIDADOS - CATALOGOS E DADOS INICIAIS
-- Banco: db_senai_bloom
-- Compatibilidade: db_Bloom_Creates.sql consolidado (128 tabelas)
-- Requisito: executar depois de db_Bloom_Creates.sql em um schema novo.
-- MySQL: 8.0.16 ou superior.
--
-- OBJETIVO
-- 1. Popular catálogos e conteúdo-base estável utilizado pelas APIs.
-- 2. Preservar nomes/códigos estáveis para Autenticação, Estudante e Instituição.
-- 3. Preparar humor, fatores, denúncias, Feed, eventos, redes, gamificação,
--    Pomodoro, conteúdo de relaxamento e modos iniciais da Capivara.
--
-- SEGURANÇA E IDEMPOTÊNCIA
-- - Não cria usuários, credenciais, administradores, funcionários, alunos,
--   instituições, matrículas, eventos, comunicados, denúncias ou mensagens fictícias.
-- - Não contém senhas, hashes demonstrativos, tokens OAuth, chaves de provedores,
--   credenciais Azure, segredos SMTP, arquivos binários ou domínios de exemplo.
-- - Catálogos com UNIQUE usam UPSERT; catálogos sem UNIQUE verificam a chave
--   natural antes de inserir, permitindo executar o arquivo novamente.
-- - Estados são carregados com códigos oficiais IBGE. Municípios serão gravados
--   pela API Instituição após consulta oficial ao IBGE e seleção do usuário.
-- - tbl_intervalo recebe três sugestões de horário para compatibilidade; novos intervalos continuam dinâmicos por turma.
-- - tbl_musica permanece vazia: metadados e licenças vêm da integração Jamendo.
-- - tbl_midia e tabelas transacionais permanecem vazias até operações reais.
--
-- IMAGENS DE CATÁLOGO
-- - Humor e ícones recebem pequenos SVGs embutidos como data URI, sem depender
--   de URLs externas fictícias. As artes oficiais podem substituir esses SVGs.
-- - Conquistas, roupas e exercícios ficam sem imagem até envio das artes ao Azure.
--
-- ORDEM GERAL
-- 1. db_Bloom_Creates.sql
-- 2. db_Bloom_Inserts.sql (este arquivo)
-- 3. db_Bloom_Functions.sql
-- 4. db_Bloom_Indexes.sql
-- 5. db_Bloom_Procedures.sql
-- 6. db_Bloom_Triggers.sql
-- 7. db_Bloom_Views.sql
-- ============================================================================

SET NAMES utf8mb4;
USE db_senai_bloom;

START TRANSACTION;


-- ============================================================================
-- 1. IDENTIDADE, PERFIS E PROVEDORES DE LOGIN
-- IDs 1/2/3 preservam a sequência usada pelos cadastros atuais.
-- ============================================================================

INSERT INTO `tbl_tipo_perfil` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Aluno', 'aluno', 1),
    (2, 'Funcionario', 'funcionario', 1),
    (3, 'Administrador', 'administrador', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tipo_login` (`id`, `tipo`, `codigo`)
VALUES
    (1, 'Padrao', 'padrao'),
    (2, 'Google', 'google'),
    (3, 'Facebook', 'facebook')
ON DUPLICATE KEY UPDATE `tipo` = VALUES(`tipo`), `codigo` = VALUES(`codigo`);


-- ============================================================================
-- 2. UNIDADES DA FEDERACAO (IBGE)
-- Os municípios não são carregados em massa; a API persiste o município usado.
-- ============================================================================

INSERT INTO `tbl_estado` (`codigo_ibge`, `nome`, `sigla`)
VALUES
    (11, 'Rondônia', 'RO'),
    (12, 'Acre', 'AC'),
    (13, 'Amazonas', 'AM'),
    (14, 'Roraima', 'RR'),
    (15, 'Pará', 'PA'),
    (16, 'Amapá', 'AP'),
    (17, 'Tocantins', 'TO'),
    (21, 'Maranhão', 'MA'),
    (22, 'Piauí', 'PI'),
    (23, 'Ceará', 'CE'),
    (24, 'Rio Grande do Norte', 'RN'),
    (25, 'Paraíba', 'PB'),
    (26, 'Pernambuco', 'PE'),
    (27, 'Alagoas', 'AL'),
    (28, 'Sergipe', 'SE'),
    (29, 'Bahia', 'BA'),
    (31, 'Minas Gerais', 'MG'),
    (32, 'Espírito Santo', 'ES'),
    (33, 'Rio de Janeiro', 'RJ'),
    (35, 'São Paulo', 'SP'),
    (41, 'Paraná', 'PR'),
    (42, 'Santa Catarina', 'SC'),
    (43, 'Rio Grande do Sul', 'RS'),
    (50, 'Mato Grosso do Sul', 'MS'),
    (51, 'Mato Grosso', 'MT'),
    (52, 'Goiás', 'GO'),
    (53, 'Distrito Federal', 'DF')
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `sigla` = VALUES(`sigla`);


-- ============================================================================
-- 3. CATALOGOS INSTITUCIONAIS
-- "Todos" é filtro de consulta, não é tipo armazenado.
-- ============================================================================

INSERT INTO `tbl_tipo_evento` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Palestras', 'palestras', 1),
    (2, 'Oficinas', 'oficinas', 1),
    (3, 'Campanhas', 'campanhas', 1),
    (4, 'Festas', 'festas', 1),
    (5, 'Reuniões', 'reunioes', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tipo_comunicado` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Avisos', 'avisos', 1),
    (2, 'Informativos', 'informativos', 1),
    (3, 'Orientações', 'orientacoes', 1),
    (4, 'Eventos', 'eventos', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tipo_curso` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Técnico', 'tecnico', 1),
    (2, 'Ensino Médio', 'ensino_medio', 1),
    (3, 'Graduação', 'graduacao', 1),
    (4, 'Pós-graduação', 'pos_graduacao', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_segmento_educacional` (`id`, `segmento`, `codigo`, `ativo`)
VALUES
    (1, 'Ensino Técnico', 'ensino_tecnico', 1),
    (2, 'Ensino Médio', 'ensino_medio', 1),
    (3, 'Ensino Fundamental', 'ensino_fundamental', 1),
    (4, 'Ensino Superior', 'ensino_superior', 1)
ON DUPLICATE KEY UPDATE `segmento` = VALUES(`segmento`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tipo_sala` (`id`, `tipo`, `codigo`, `ativo`)
VALUES
    (1, 'Sala de aula', 'sala_aula', 1),
    (2, 'Auditório', 'auditorio', 1),
    (3, 'Laboratório', 'laboratorio', 1),
    (4, 'Biblioteca', 'biblioteca', 1),
    (5, 'Quadra esportiva', 'quadra_esportiva', 1),
    (6, 'Refeitório', 'refeitorio', 1),
    (7, 'Sala multiuso', 'sala_multiuso', 1)
ON DUPLICATE KEY UPDATE `tipo` = VALUES(`tipo`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_turno` (`id`, `nome`, `horario_inicio`, `horario_fim`)
VALUES
    (1, 'Manhã', '07:00:00', '12:00:00'),
    (2, 'Tarde', '13:00:00', '18:00:00'),
    (3, 'Noite', '18:00:00', '23:00:00')
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `horario_inicio` = VALUES(`horario_inicio`), `horario_fim` = VALUES(`horario_fim`);


-- Intervalos iniciais sugeridos para compatibilidade com o catálogo legado.
-- A gestão de turma pode adicionar outros horários; estes não são obrigatórios.

INSERT INTO `tbl_intervalo` (`id`, `horario_inicio`, `horario_fim`)
SELECT 1, '09:50:00', '10:00:00' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_intervalo` WHERE `horario_inicio` = '09:50:00' AND `horario_fim` = '10:00:00');
INSERT INTO `tbl_intervalo` (`id`, `horario_inicio`, `horario_fim`)
SELECT 2, '12:00:00', '13:00:00' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_intervalo` WHERE `horario_inicio` = '12:00:00' AND `horario_fim` = '13:00:00');
INSERT INTO `tbl_intervalo` (`id`, `horario_inicio`, `horario_fim`)
SELECT 3, '15:30:00', '15:45:00' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_intervalo` WHERE `horario_inicio` = '15:30:00' AND `horario_fim` = '15:45:00');

INSERT INTO `tbl_cargo` (`id`, `nome`, `codigo`, `categoria`, `ativo`)
VALUES
    (1, 'Professor', 'professor', 'funcionario', 1),
    (2, 'Assistente de coordenação', 'assistente_coordenacao', 'funcionario', 1),
    (3, 'Psicólogo', 'psicologo', 'funcionario', 1),
    (4, 'Assistente administrativo', 'assistente_administrativo', 'funcionario', 1),
    (5, 'Secretário escolar', 'secretario_escolar', 'funcionario', 1),
    (6, 'Orientador educacional', 'orientador_educacional', 'funcionario', 1),
    (7, 'Outro funcionário', 'outro_funcionario', 'funcionario', 1),
    (10, 'Coordenador', 'coordenador', 'administrativo', 1),
    (11, 'Coordenadora', 'coordenadora', 'administrativo', 1),
    (12, 'Diretor', 'diretor', 'administrativo', 1),
    (13, 'Diretora', 'diretora', 'administrativo', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `categoria` = VALUES(`categoria`), `ativo` = VALUES(`ativo`);


-- ============================================================================
-- 4. STATUS, TIPOS DE DENUNCIA E ENVOLVIDOS
-- Os códigos são estáveis; a API pode apresentar rótulos diferentes na interface.
-- ============================================================================

INSERT INTO `tbl_status_convite` (`id`, `nome`)
VALUES
    (1, 'Disponivel'),
    (2, 'Utilizado'),
    (3, 'Expirado')
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`);

INSERT INTO `tbl_status_tarefa` (`id`, `nome`)
VALUES
    (1, 'Nao iniciada'),
    (2, 'Em andamento'),
    (3, 'Pausado'),
    (4, 'Concluida')
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`);

INSERT INTO `tbl_tipo_denuncia` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Bullying', 'bullying', 1),
    (2, 'Assédio', 'assedio', 1),
    (3, 'Discriminação', 'discriminacao', 1),
    (4, 'Violência/Agressão', 'violencia', 1),
    (5, 'Ameaça', 'ameaca', 1),
    (6, 'Cyberbullying', 'cyberbullying', 1),
    (7, 'Outro', 'outro', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tipo_envolvido` (`id`, `tipo`, `codigo`, `ativo`)
VALUES
    (1, 'Alunos', 'alunos', 1),
    (2, 'Professores', 'professores', 1),
    (3, 'Funcionários', 'funcionarios', 1),
    (4, 'Grupo de pessoas', 'grupo_pessoas', 1),
    (5, 'Outra pessoa', 'outra_pessoa', 1),
    (6, 'Não sei/prefiro não responder', 'nao_sei_prefiro_nao_responder', 1),
    (7, 'Outros', 'outros', 1)
ON DUPLICATE KEY UPDATE `tipo` = VALUES(`tipo`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_status_denuncia` (`id`, `codigo`, `nome`, `ordem`, `terminal`, `ativo`)
VALUES
    (1, 'enviada', 'Enviada', 1, 0, 1),
    (2, 'lida_pela_equipe', 'Lida pela equipe', 2, 0, 1),
    (3, 'em_andamento', 'Em andamento', 3, 0, 1),
    (4, 'encerrada', 'Encerrada', 4, 1, 1)
ON DUPLICATE KEY UPDATE `codigo` = VALUES(`codigo`), `nome` = VALUES(`nome`), `ordem` = VALUES(`ordem`), `terminal` = VALUES(`terminal`), `ativo` = VALUES(`ativo`);


-- ============================================================================
-- 5. HUMOR E FATORES DE BEM-ESTAR
-- A tela do aluno usa cinco códigos; o catálogo mantém os seis estados legados.
-- categoria_analitica padroniza as quatro classes usadas pela Instituição.
-- ============================================================================

INSERT INTO `tbl_humor` (`id`, `nome`, `codigo`, `categoria_analitica`, `ordem`, `icone_url`, `ativo`)
VALUES
    (1, 'Muito bem', 'muito_bem', 'bem', 1, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3BhbGVncmVlbicvPjx0ZXh0IHg9JzEnIHk9JzcnIGZvbnQtc2l6ZT0nNSc+Oik8L3RleHQ+PC9zdmc+', 1),
    (2, 'Bem', 'bem', 'bem', 2, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J2xpZ2h0Z3JlZW4nLz48dGV4dCB4PScxJyB5PSc3JyBmb250LXNpemU9JzUnPjopPC90ZXh0Pjwvc3ZnPg==', 1),
    (3, 'Regular', 'normal', 'regular', 3, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J2toYWtpJy8+PHRleHQgeD0nMScgeT0nNycgZm9udC1zaXplPSc1Jz46fDwvdGV4dD48L3N2Zz4=', 1),
    (4, 'Atenção', 'nao_muito_bem', 'atencao', 4, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J29yYW5nZScvPjx0ZXh0IHg9JzEnIHk9JzcnIGZvbnQtc2l6ZT0nNSc+Oig8L3RleHQ+PC9zdmc+', 1),
    (5, 'Alerta', 'alerta', 'alerta', 5, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3RvbWF0bycvPjx0ZXh0IHg9JzEnIHk9JzcnIGZvbnQtc2l6ZT0nNSc+Ok88L3RleHQ+PC9zdmc+', 1),
    (6, 'Sobrecarregado', 'sobrecarregado', 'alerta', 6, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3NhbG1vbicvPjx0ZXh0IHg9JzEnIHk9JzcnIGZvbnQtc2l6ZT0nNSc+Oig8L3RleHQ+PC9zdmc+', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `categoria_analitica` = VALUES(`categoria_analitica`), `ordem` = VALUES(`ordem`), `icone_url` = VALUES(`icone_url`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_fator_impacto` (`id`, `nome`, `codigo`, `descricao`, `ativo`)
VALUES
    (1, 'Sobrecarga acadêmica', 'sobrecarga_academica', 'Relatos relacionados ao volume de tarefas e demandas escolares.', 1),
    (2, 'Qualidade do sono', 'qualidade_de_sono', 'Fator autorrelatado relacionado ao descanso e ao sono.', 1),
    (3, 'Ansiedade aos estudos', 'ansiedade', 'Relatos de ansiedade relacionados aos estudos.', 1),
    (4, 'Organização', 'organizacao', 'Organização da rotina, tarefas e cronogramas.', 1),
    (5, 'Pertencimento', 'falta_de_pertencimento', 'Percepção de pertencimento e integração na comunidade escolar.', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `descricao` = VALUES(`descricao`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_fator_influencia` (`id`, `nome`, `codigo`, `permite_descricao`, `ativo`)
VALUES
    (1, 'Conteúdo', 'conteudo', 0, 1),
    (2, 'Colegas', 'colegas', 0, 1),
    (3, 'Professor', 'professor', 0, 1),
    (4, 'Cansaço', 'cansaco', 0, 1),
    (5, 'Atividades', 'atividades', 0, 1),
    (6, 'Provas', 'provas', 0, 1),
    (7, 'Apresentação', 'apresentacao', 0, 1),
    (8, 'Outro', 'outro', 1, 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `permite_descricao` = VALUES(`permite_descricao`), `ativo` = VALUES(`ativo`);


-- ============================================================================
-- 6. CATEGORIAS E CATALOGOS AUXILIARES DO ESTUDANTE
-- ============================================================================

INSERT INTO `tbl_tipo_conquista` (`id`, `nome`)
SELECT 1, 'Atividade' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tipo_conquista` WHERE `nome` = 'Atividade');
INSERT INTO `tbl_tipo_conquista` (`id`, `nome`)
SELECT 2, 'Skin' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tipo_conquista` WHERE `nome` = 'Skin');
INSERT INTO `tbl_tipo_conquista` (`id`, `nome`)
SELECT 3, 'Título' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tipo_conquista` WHERE `nome` = 'Título');

INSERT INTO `tbl_categoria_musica` (`id`, `nome`)
SELECT 1, 'Estudar' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_musica` WHERE `nome` = 'Estudar');
INSERT INTO `tbl_categoria_musica` (`id`, `nome`)
SELECT 2, 'Dormir' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_musica` WHERE `nome` = 'Dormir');
INSERT INTO `tbl_categoria_musica` (`id`, `nome`)
SELECT 3, 'Energizar' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_musica` WHERE `nome` = 'Energizar');

INSERT INTO `tbl_categoria_peca` (`id`, `nome`)
SELECT 1, 'Blusas' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_peca` WHERE `nome` = 'Blusas');
INSERT INTO `tbl_categoria_peca` (`id`, `nome`)
SELECT 2, 'Calças' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_peca` WHERE `nome` = 'Calças');
INSERT INTO `tbl_categoria_peca` (`id`, `nome`)
SELECT 3, 'Acessórios' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_peca` WHERE `nome` = 'Acessórios');

INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 1, 'Segunda' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Segunda');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 2, 'Terça' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Terça');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 3, 'Quarta' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Quarta');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 4, 'Quinta' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Quinta');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 5, 'Sexta' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Sexta');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 6, 'Sábado' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Sábado');
INSERT INTO `tbl_dia_semana` (`id`, `nome`)
SELECT 7, 'Domingo' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_dia_semana` WHERE `nome` = 'Domingo');

INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 1, 'Spam' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Spam');
INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 2, 'Discurso de ódio' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Discurso de ódio');
INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 3, 'Conteúdo sexual' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Conteúdo sexual');
INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 4, 'Assédio' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Assédio');
INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 5, 'Informação falsa' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Informação falsa');
INSERT INTO `tbl_motivo_reporte` (`id`, `nome`)
SELECT 6, 'Outro' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_motivo_reporte` WHERE `nome` = 'Outro');

INSERT INTO `tbl_categoria_rede_apoio` (`id`, `nome`, `codigo`, `ativo`)
VALUES
    (1, 'Saúde mental', 'saude_mental', 1),
    (2, 'Saúde', 'saude', 1),
    (3, 'Assistência social', 'assistencia_social', 1),
    (4, 'Proteção', 'protecao', 1)
ON DUPLICATE KEY UPDATE `nome` = VALUES(`nome`), `codigo` = VALUES(`codigo`), `ativo` = VALUES(`ativo`);

INSERT INTO `tbl_tag` (`id`, `nome`)
SELECT 1, 'Conscientizar' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tag` WHERE `nome` = 'Conscientizar');
INSERT INTO `tbl_tag` (`id`, `nome`)
SELECT 2, 'Cuidar' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tag` WHERE `nome` = 'Cuidar');
INSERT INTO `tbl_tag` (`id`, `nome`)
SELECT 3, 'Palestra' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tag` WHERE `nome` = 'Palestra');
INSERT INTO `tbl_tag` (`id`, `nome`)
SELECT 4, 'Senai' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tag` WHERE `nome` = 'Senai');
INSERT INTO `tbl_tag` (`id`, `nome`)
SELECT 5, 'Ajuda' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_tag` WHERE `nome` = 'Ajuda');


-- Ícones SVG básicos embutidos: não dependem de um domínio de exemplo.
-- O Front-end pode substituir os SVGs pelas artes oficiais carregadas no Azure.

INSERT INTO `tbl_icone` (`id`, `url_icone`)
SELECT 1, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3NlYWdyZWVuJy8+PHRleHQgeD0nMicgeT0nNycgZm9udC1zaXplPSc2JyBmaWxsPSd3aGl0ZSc+4pi3PC90ZXh0Pjwvc3ZnPg==' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_icone` WHERE `url_icone` = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3NlYWdyZWVuJy8+PHRleHQgeD0nMicgeT0nNycgZm9udC1zaXplPSc2JyBmaWxsPSd3aGl0ZSc+4pi3PC90ZXh0Pjwvc3ZnPg==');
INSERT INTO `tbl_icone` (`id`, `url_icone`)
SELECT 2, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3NpZW5uYScvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKWpjwvdGV4dD48L3N2Zz4=' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_icone` WHERE `url_icone` = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3NpZW5uYScvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKWpjwvdGV4dD48L3N2Zz4=');
INSERT INTO `tbl_icone` (`id`, `url_icone`)
SELECT 3, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3RvbWF0bycvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKZoTwvdGV4dD48L3N2Zz4=' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_icone` WHERE `url_icone` = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3RvbWF0bycvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKZoTwvdGV4dD48L3N2Zz4=');
INSERT INTO `tbl_icone` (`id`, `url_icone`)
SELECT 4, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3JveWFsYmx1ZScvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKXtzwvdGV4dD48L3N2Zz4=' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_icone` WHERE `url_icone` = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J3JveWFsYmx1ZScvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKXtzwvdGV4dD48L3N2Zz4=');
INSERT INTO `tbl_icone` (`id`, `url_icone`)
SELECT 5, 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J2RhcmtncmVlbicvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKckzwvdGV4dD48L3N2Zz4=' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_icone` WHERE `url_icone` = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHZpZXdCb3g9JzAgMCAxMCAxMCc+PGNpcmNsZSBjeD0nNScgY3k9JzUnIHI9JzUnIGZpbGw9J2RhcmtncmVlbicvPjx0ZXh0IHg9JzInIHk9JzcnIGZvbnQtc2l6ZT0nNicgZmlsbD0nd2hpdGUnPuKckzwvdGV4dD48L3N2Zz4=');

INSERT INTO `tbl_categoria_anotacao` (`id`, `nome`, `descricao`, `url_foto_capa`)
SELECT 1, 'Estudos', 'Anotações relacionadas aos estudos e atividades.', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_anotacao` WHERE `nome` = 'Estudos');
INSERT INTO `tbl_categoria_anotacao` (`id`, `nome`, `descricao`, `url_foto_capa`)
SELECT 2, 'Ideias', 'Ideias, projetos e inspirações.', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_anotacao` WHERE `nome` = 'Ideias');
INSERT INTO `tbl_categoria_anotacao` (`id`, `nome`, `descricao`, `url_foto_capa`)
SELECT 3, 'Não esquecer', 'Lembretes e informações importantes.', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_categoria_anotacao` WHERE `nome` = 'Não esquecer');


-- ============================================================================
-- 7. INDICADORES INSTITUCIONAIS
-- Os snapshots não são pré-preenchidos; serão calculados a partir dos registros.
-- ============================================================================

INSERT INTO `tbl_indicador_tipo` (`id`, `codigo`, `nome`, `descricao`, `polaridade_positiva`, `ativo`)
VALUES
    (1, 'indice_bem_estar', 'Índice de bem-estar', 'Percentual consolidado de estudantes classificados na categoria Bem.', 1, 1),
    (2, 'participacao', 'Participação', 'Percentual de participação conforme ações institucionais efetivamente registradas.', 1, 1),
    (3, 'turmas_em_atencao', 'Turmas em atenção', 'Quantidade de turmas que atingem a regra institucional de atenção.', 0, 1),
    (4, 'bem', 'Bem', 'Percentual de estudantes classificados na categoria Bem.', 1, 1),
    (5, 'atencao', 'Atenção', 'Percentual de estudantes classificados na categoria Atenção.', 0, 1),
    (6, 'regular', 'Regular', 'Percentual de estudantes classificados na categoria Regular.', 0, 1),
    (7, 'alerta', 'Alerta', 'Percentual de estudantes classificados na categoria Alerta.', 0, 1),
    (8, 'estresse_academico', 'Estresse acadêmico', 'Frequência proporcional de registros associados à sobrecarga acadêmica.', 0, 1),
    (9, 'qualidade_sono', 'Qualidade do sono', 'Indicador comportamental de uso noturno; não é uma medição direta da qualidade do sono.', 0, 1),
    (10, 'ansiedade_estudos', 'Ansiedade aos estudos', 'Frequência proporcional de registros associados à ansiedade nos estudos.', 0, 1),
    (11, 'organizacao', 'Organização', 'Indicador de organização e conclusão de tarefas e cronogramas.', 1, 1),
    (12, 'pertencimento', 'Pertencimento', 'Indicador de integração e percepção de pertencimento.', 1, 1),
    (13, 'sobrecarga_academica', 'Sobrecarga acadêmica', 'Frequência proporcional de registros associados à sobrecarga acadêmica.', 0, 1)
ON DUPLICATE KEY UPDATE `codigo` = VALUES(`codigo`), `nome` = VALUES(`nome`), `descricao` = VALUES(`descricao`), `polaridade_positiva` = VALUES(`polaridade_positiva`), `ativo` = VALUES(`ativo`);


-- ============================================================================
-- 8. GAMIFICACAO: CONQUISTAS, TITULOS E CONJUNTOS BASE
-- As artes oficiais poderão ser vinculadas depois por meio do Azure Blob.
-- ============================================================================

INSERT INTO tbl_conquista (nome, descricao, icone_url, id_tipo_conquista)
SELECT 'Primeiro passo', 'Faça seu primeiro registro no diário.', NULL,
       (SELECT id FROM tbl_tipo_conquista WHERE nome = 'Atividade' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conquista WHERE nome = 'Primeiro passo');

INSERT INTO tbl_conquista (nome, descricao, icone_url, id_tipo_conquista)
SELECT 'Capivara Dino', 'Registre seu humor por 10 dias consecutivos.', NULL,
       (SELECT id FROM tbl_tipo_conquista WHERE nome = 'Skin' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conquista WHERE nome = 'Capivara Dino');

INSERT INTO tbl_conquista (nome, descricao, icone_url, id_tipo_conquista)
SELECT 'Mentor do clã', 'Interaja com a comunidade 10 vezes.', NULL,
       (SELECT id FROM tbl_tipo_conquista WHERE nome = 'Título' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conquista WHERE nome = 'Mentor do clã');

INSERT INTO tbl_titulo (nome, url_icone, id_conquista)
SELECT 'Explorador da calma', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Primeiro passo' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_titulo WHERE nome = 'Explorador da calma');

INSERT INTO tbl_titulo (nome, url_icone, id_conquista)
SELECT 'Jardineiro do humor', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Capivara Dino' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_titulo WHERE nome = 'Jardineiro do humor');

INSERT INTO tbl_titulo (nome, url_icone, id_conquista)
SELECT 'Mentor do clã', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Mentor do clã' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_titulo WHERE nome = 'Mentor do clã');

INSERT INTO tbl_conjunto_capivara (nome, imagem_url, id_conquista)
SELECT 'Capivara Folhinha', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Primeiro passo' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conjunto_capivara WHERE nome = 'Capivara Folhinha');

INSERT INTO tbl_conjunto_capivara (nome, imagem_url, id_conquista)
SELECT 'Capivara Cavaleiro', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Capivara Dino' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conjunto_capivara WHERE nome = 'Capivara Cavaleiro');

INSERT INTO tbl_conjunto_capivara (nome, imagem_url, id_conquista)
SELECT 'Capivara Dino', NULL, (SELECT id FROM tbl_conquista WHERE nome = 'Capivara Dino' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_conjunto_capivara WHERE nome = 'Capivara Dino');

INSERT INTO tbl_peca_capivara (nome, imagem_url, id_conjunto_capivara, id_categoria_peca)
SELECT 'Camiseta folha', NULL,
       (SELECT id FROM tbl_conjunto_capivara WHERE nome = 'Capivara Folhinha' LIMIT 1),
       (SELECT id FROM tbl_categoria_peca WHERE nome = 'Blusas' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_peca_capivara WHERE nome = 'Camiseta folha');

INSERT INTO tbl_peca_capivara (nome, imagem_url, id_conjunto_capivara, id_categoria_peca)
SELECT 'Calça de armadura', NULL,
       (SELECT id FROM tbl_conjunto_capivara WHERE nome = 'Capivara Cavaleiro' LIMIT 1),
       (SELECT id FROM tbl_categoria_peca WHERE nome = 'Calças' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_peca_capivara WHERE nome = 'Calça de armadura');

INSERT INTO tbl_peca_capivara (nome, imagem_url, id_conjunto_capivara, id_categoria_peca)
SELECT 'Chapéu de dinossauro', NULL,
       (SELECT id FROM tbl_conjunto_capivara WHERE nome = 'Capivara Dino' LIMIT 1),
       (SELECT id FROM tbl_categoria_peca WHERE nome = 'Acessórios' LIMIT 1)
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM tbl_peca_capivara WHERE nome = 'Chapéu de dinossauro');


-- Regras iniciais seguras. A conquista social fica sem automação até que os
-- eventos de interação que contam para ela sejam definidos e homologados.
INSERT INTO tbl_regra_conquista (codigo_acao, tipo_regra, quantidade_requerida, ativa, id_conquista)
SELECT 'DIARIO_CRIADO', 'CONTADOR', 1, 1, id
FROM tbl_conquista
WHERE nome = 'Primeiro passo'
ON DUPLICATE KEY UPDATE
    tipo_regra = VALUES(tipo_regra),
    quantidade_requerida = VALUES(quantidade_requerida),
    ativa = VALUES(ativa);

INSERT INTO tbl_regra_conquista (codigo_acao, tipo_regra, quantidade_requerida, ativa, id_conquista)
SELECT 'DIARIO_CRIADO', 'DIAS_CONSECUTIVOS', 10, 1, id
FROM tbl_conquista
WHERE nome = 'Capivara Dino'
ON DUPLICATE KEY UPDATE
    tipo_regra = VALUES(tipo_regra),
    quantidade_requerida = VALUES(quantidade_requerida),
    ativa = VALUES(ativa);


-- ============================================================================
-- 9. POMODORO: CONFIGURACOES PADRAO
-- ============================================================================

INSERT INTO `tbl_pomodoro` (`id`, `tempo_de_estudo`, `pausa_curta`, `pausa_longa`, `ciclos_totais`)
SELECT 1, 25, 5, 20, 4 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_pomodoro` WHERE `tempo_de_estudo` = 25 AND `pausa_curta` = 5 AND `pausa_longa` = 20 AND `ciclos_totais` = 4);
INSERT INTO `tbl_pomodoro` (`id`, `tempo_de_estudo`, `pausa_curta`, `pausa_longa`, `ciclos_totais`)
SELECT 2, 50, 10, 30, 4 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_pomodoro` WHERE `tempo_de_estudo` = 50 AND `pausa_curta` = 10 AND `pausa_longa` = 30 AND `ciclos_totais` = 4);
INSERT INTO `tbl_pomodoro` (`id`, `tempo_de_estudo`, `pausa_curta`, `pausa_longa`, `ciclos_totais`)
SELECT 3, 20, 5, 15, 3 FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_pomodoro` WHERE `tempo_de_estudo` = 20 AND `pausa_curta` = 5 AND `pausa_longa` = 15 AND `ciclos_totais` = 3);


-- ============================================================================
-- 10. EXERCICIOS DE PAUSA E RELAXAMENTO
-- O conteúdo textual inicial é funcional; imagens e áudios oficiais ficam no Azure.
-- ============================================================================

INSERT INTO tbl_exercicio (id, nome, descricao, icone_url, duracao_minutos, url_imagem_fundo)
VALUES (1, 'Desacelera', 'Prática breve de respiração e pausa consciente.', NULL, 5, NULL)
ON DUPLICATE KEY UPDATE
    nome = VALUES(nome),
    descricao = VALUES(descricao),
    duracao_minutos = VALUES(duracao_minutos);

INSERT INTO tbl_exercicio (id, nome, descricao, icone_url, duracao_minutos, url_imagem_fundo)
VALUES (2, 'Durma bem', 'Exercício de relaxamento para preparar o momento de descanso.', NULL, 10, NULL)
ON DUPLICATE KEY UPDATE
    nome = VALUES(nome),
    descricao = VALUES(descricao),
    duracao_minutos = VALUES(duracao_minutos);

INSERT INTO tbl_exercicio (id, nome, descricao, icone_url, duracao_minutos, url_imagem_fundo)
VALUES (3, 'Aqui e agora', 'Prática breve de atenção ao momento presente.', NULL, 8, NULL)
ON DUPLICATE KEY UPDATE
    nome = VALUES(nome),
    descricao = VALUES(descricao),
    duracao_minutos = VALUES(duracao_minutos);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (1, 1, 'Comece com calma', 'Encontre uma posição confortável e observe sua respiração.', 'Respire sem forçar.', NULL, 1)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (2, 2, 'Atenção ao corpo', 'Perceba os pontos de contato do corpo com a cadeira ou o chão.', 'Não precisa mudar nada.', NULL, 1)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (3, 3, 'Retorne ao momento', 'Observe o ambiente e retome sua atividade no seu ritmo.', 'Faça uma pausa se precisar.', NULL, 1)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (4, 1, 'Prepare o descanso', 'Reduza estímulos e acomode-se em um local tranquilo.', 'Escolha um ritmo confortável.', NULL, 2)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (5, 2, 'Respiração tranquila', 'Inspire e expire suavemente, sem prender o ar.', 'Não force a respiração.', NULL, 2)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (6, 3, 'Finalize', 'Perceba como está se sentindo e encerre a prática quando desejar.', 'Cada pessoa tem seu próprio ritmo.', NULL, 2)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (7, 1, 'Observe', 'Identifique cinco coisas que consegue ver ao seu redor.', 'Observe sem julgar.', NULL, 3)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (8, 2, 'Perceba sensações', 'Note quatro sensações físicas ou pontos de contato.', 'Vá com tranquilidade.', NULL, 3)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);

INSERT INTO tbl_etapa (id, ordem, titulo, instrucao, dica, midia_url, id_exercicio)
VALUES (9, 3, 'Conclua', 'Escolha uma pequena ação para continuar seu dia.', 'Uma etapa de cada vez.', NULL, 3)
ON DUPLICATE KEY UPDATE
    titulo = VALUES(titulo),
    instrucao = VALUES(instrucao),
    dica = VALUES(dica),
    id_exercicio = VALUES(id_exercicio);


-- ============================================================================
-- 11. MODOS INICIAIS DA CAPIVARA
-- O histórico de conversas e mensagens permanece vazio até o estudante usar o chat.
-- ============================================================================

INSERT INTO `tbl_preview_conversa` (`id`, `titulo`, `texto_base`, `icone_url`, `descricao`)
SELECT 1, 'Quero refletir', 'Vamos pensar juntos.', NULL, 'quero_refletir' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_preview_conversa` WHERE `titulo` = 'Quero refletir');
INSERT INTO `tbl_preview_conversa` (`id`, `titulo`, `texto_base`, `icone_url`, `descricao`)
SELECT 2, 'Meu dia', 'Me conta como foi hoje.', NULL, 'meu_dia' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_preview_conversa` WHERE `titulo` = 'Meu dia');
INSERT INTO `tbl_preview_conversa` (`id`, `titulo`, `texto_base`, `icone_url`, `descricao`)
SELECT 3, 'Quero desabafar', 'Tem algo na minha cabeça.', NULL, 'quero_desabafar' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_preview_conversa` WHERE `titulo` = 'Quero desabafar');
INSERT INTO `tbl_preview_conversa` (`id`, `titulo`, `texto_base`, `icone_url`, `descricao`)
SELECT 4, 'Só na conversa', 'Sem assunto específico.', NULL, 'so_na_conversa' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM `tbl_preview_conversa` WHERE `titulo` = 'Só na conversa');


-- As frases rápidas do Bloco 2 são configuração de interface/serviço:
-- "Como estou me sentindo.", "Algo está me preocupando.",
-- "Uma coisa boa aconteceu". Elas não são mensagens do histórico.

-- ============================================================================
-- 12. REDES DE APOIO E DEMAIS DADOS OPERACIONAIS
-- ============================================================================
-- Não inserir redes fictícias, locais de ocorrência sem instituição, imagens,
-- avaliações, participantes ou mensagens de exemplo. As categorias acima são
-- o único conteúdo inicial deste módulo. Resultados Overpass só viram cadastro
-- após seleção e confirmação pelo Administrador.
--
-- Tabelas operacionais que devem iniciar vazias:
-- tbl_usuario, tbl_credencial, tbl_recuperacao_senha, tbl_aluno, tbl_instituicao,
-- tbl_administrador_instituicao, tbl_funcionario, tbl_funcionario_instituicao,
-- tbl_curso, tbl_materia, tbl_turma, tbl_turma_intervalo, tbl_sala,
-- tbl_materia_turma, tbl_aula_ocorrencia, tbl_convite, tbl_matricula,
-- tbl_materia_aluno, tbl_avaliacao_materia, tbl_diario, tbl_evento,
-- tbl_evento_turma, tbl_evento_participacao, tbl_comunicado, tbl_comunicado_sala,
-- tbl_comunicado_tag, tbl_comunicado_leitura, tbl_comentario,
-- tbl_comunicado_curtida, tbl_comentario_favorito, tbl_rede_de_apoio,
-- tbl_instituicao_rede_apoio, tbl_denuncia, tbl_denuncia_tipo,
-- tbl_denuncia_envolvido, tbl_auditoria_denuncia, tbl_chat_anonimo,
-- tbl_mensagem_chat, tbl_notificacao, tbl_midia, tbl_musica,
-- tbl_aluno_musica_favorita, tbl_conversa_chatbot, tbl_mensagem_chatbot,
-- tbl_evento_recorrencia, tbl_comunicado_recorrencia, tbl_turma_codigo_acesso,
-- tbl_turma_codigo_acesso_uso, tbl_preferencia_vinculo_institucional,
-- tbl_indicador_instituicao_snapshot, tbl_historico_acesso_aluno,
-- tbl_avaliacao_rede_apoio, tbl_execucao_ia, tbl_moderacao_chatbot,
-- tbl_email_outbox, tbl_local_instituicao e tabelas de histórico transacional.
-- Esses registros dependem de conta, instituição, matrícula, consentimento,
-- publicação, upload ou ação real.

COMMIT;
