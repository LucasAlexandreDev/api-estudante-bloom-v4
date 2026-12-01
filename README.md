# Bloom — API de Estudante V4

**Responsável:** Lucas Alexandre da Silva  
**Versão:** 4.0.0  
**Prefixo:** `/v1/bloom/estudante`  
**Porta local:** `8081`

A V4 reúne os recursos pessoais do estudante e passa a consumir os dados institucionais exclusivamente pela API de Instituição. A validação de cadastro, login, token e sessão continua centralizada na API de Autenticação.

> O chatbot da capivara não faz parte desta entrega. O módulo `/capivara` que permanece é somente o inventário/equipamento da capivara de gamificação (peças, conjuntos e categorias); não é um chat de IA.

## 1. Tecnologias e padrão de código

- Node.js 18.18 ou superior, Express 5, CommonJS (`require` / `module.exports`) e MySQL 8.
- Knex Query Builder para acesso ao banco, sem camada DTO e sem classes.
- Organização por `controller`, `service`, `model/DAO`, `routes`, `middleware`, `config` e `utils`.
- Controllers validam os dados e chamam Services/DAOs; DAOs concentram consultas e transações.
- Comentários em português, cabeçalho de arquivo, nomes completos e explicações diretas.

## 2. Instalação local

1. Descompacte a API em uma pasta própria.
2. Instale Node.js 18.18+ e MySQL 8.
3. Copie `.env.example` para `.env` e preencha os valores reais.
4. Execute `npm install`.
5. Confira a sintaxe e os testes locais.
6. Inicie primeiro a API de Autenticação (`8080`), depois a API de Instituição (`8082`) e por último esta API (`8081`).

```bash
npm install
npm run check
npm test
npm start
```

Endereços locais:

- Health: `http://localhost:8081/`
- Liveness: `http://localhost:8081/health/live`
- Readiness: `http://localhost:8081/health/ready`
- Swagger UI: `http://localhost:8081/docs`
- OpenAPI: `http://localhost:8081/docs/openapi.yaml`
- OpenAPI: `docs/openapi.yaml`
- Coleção Postman: `docs/postman-estudante-bloom-v4-atualizacoes.json`
- Ambiente Postman: `docs/postman-environment-estudante-v4.json`
- Contratos V4: `docs/ALTERACOES_V4.md`
- Compatibilidade institucional: `docs/COMPATIBILIDADE_API_INSTITUICAO_V4.md`
- Migração aditiva: `database/migrations/20261126_v4_estudante_diario.sql`

## 3. Banco de dados

A pasta `database/` contém cópias dos scripts finais usados no banco atual: CREATE, INSERTS, Functions, Indexes, Procedures, Triggers e Views. Eles foram incluídos como referência e para facilitar auditoria da versão.

**Como o banco já foi criado e os scripts foram executados, não execute novamente o CREATE nem os INSERTS no banco populado.** Faça backup antes de qualquer alteração estrutural. A estrutura de calendário utiliza `tbl_compromisso.icone_url` para armazenar a URL da imagem enviada na requisição; não depende mais de `tbl_icone_compromisso` nem de ícones padrão. A anotação mantém a coluna `tbl_anotacao.url_foto_capa`, preenchida pela imagem recebida no campo multipart `icone`. A API não cria tabelas adicionais para essas imagens.

Ordem de referência para uma instalação realmente nova, não para o banco já preenchido:

1. `database/reference/db_Bloom_Creates.sql`
2. `database/inserts/db_Bloom_Inserts.sql`
3. `database/views/db_Bloom_Views.sql`
4. `database/functions/db_Bloom_Functions.sql`
5. `database/procedures/db_Bloom_Procedures.sql`
6. `database/indexes/db_Bloom_Indexes.sql`
7. `database/triggers/db_Bloom_Triggers.sql`

## 4. Integração com Autenticação

As rotas de cadastro, login, login social e recuperação encaminham as requisições à API de Autenticação. Em todas as rotas protegidas, o middleware consulta `GET /v1/bloom/autenticacao/me` e valida o token.

O `id_aluno` e o `id_usuario` são obtidos da resposta autenticada. A API não aceita que o aplicativo escolha o identificador do estudante para acessar seus próprios dados.

Configure `AUTH_API_BASE_URL`, `AUTH_API_PREFIX` e `AUTH_API_TIMEOUT_MS` no `.env`.

## 5. Integração com API de Instituição — opção B

Dados que pertencem à instituição (instituição, cursos, turmas, grade, eventos, comunicados/feed, redes de apoio e denúncias) são consultados ou alterados pela API de Estudante por meio de chamadas HTTP à API de Instituição. O histórico e o envio alternativo das mensagens do chat também usam REST; o tempo real usa Socket.IO diretamente na API Instituição, conforme a seção de chat. A API Estudante não consulta diretamente as tabelas institucionais para montar essas telas.

Configure:

```env
INSTITUICAO_API_BASE_URL=http://localhost:8082
INSTITUICAO_API_ESTUDANTE_PREFIX=/v1/bloom/instituicao/integracao/estudante
INSTITUICAO_API_TIMEOUT_MS=10000
INSTITUICAO_API_SERVICE_KEY=SEGREDO_COMPARTILHADO_ENTRE_AS_APIS
```

`INSTITUICAO_API_SERVICE_KEY` é uma credencial entre servidores. O middleware da API de Instituição deverá validar `X-Bloom-Integration-Key` e `X-Estudante-Id`. Essa chave nunca deve ser enviada pelo aplicativo móvel ou pelo navegador.

**Contrato da integração:** as rotas de instituições, vínculos, cursos, turmas, grade, aulas, eventos, feed, redes de apoio e denúncias são fachadas HTTP da API Estudante para o gateway privado da API Instituição. A API de Estudante envia o ID obtido da sessão validada em `X-Estudante-Id` e remove identificadores de estudante enviados no corpo ou na query. A API Instituição valida a chave de serviço, confirma que o ID corresponde a um estudante ativo e aplica as regras de vínculo em cada operação.

As duas APIs também fazem proxy de mídia: imagens institucionais são disponibilizadas pela API Estudante após validação de matrícula ativa; evidências são disponibilizadas por uma rota própria que valida se a denúncia pertence ao estudante. A API Instituição consulta a API Estudante no sentido inverso apenas para indicadores coletivos, usando uma credencial distinta. Consulte `docs/COMPATIBILIDADE_API_INSTITUICAO_V4.md` para a matriz e os pares de configuração.

**Configuração obrigatória:** `INSTITUICAO_API_SERVICE_KEY` na API Estudante precisa ser exatamente igual a `INTEGRACAO_ESTUDANTE_SERVICE_KEY` na API Instituição. A chave `INTEGRACAO_INSTITUICAO_TOKEN` (Estudante) precisa ser igual a `ESTUDANTE_API_INTEGRATION_TOKEN` (Instituição); esse é outro segredo, usado na direção inversa.

## 6. JSON organizado por módulos

As respostas mantêm o envelope padrão Bloom (`status`, `status_code`, `message`, `response`). Quando uma operação reúne mais de um assunto, os dados são agrupados em objetos nomeados. Exemplo da Home:

```json
{
  "response": {
    "aluno": { "perfil": {}, "gamificacao": {} },
    "instituicao": { "vinculadas": {}, "contexto": {} },
    "aulas": { "dados": {} },
    "eventos": { "dados": {} },
    "feed": { "dados": {} },
    "notificacoes": { "itens": [] }
  }
}
```

Os retornos dos módulos institucionais também seguem essa organização: `instituicao`, `participacao`, `curso`, `turma`, `eventos`, `publicacoes`, `interacoes`, `denuncia`, `mensagens` ou `redes_apoio`, conforme a operação. Não há um JSON achatado com todos os campos misturados.

## 7. Avaliação de aula e cálculo dos indicadores

O envio individual é recebido pela API de Estudante. A API valida o contexto da aula na API de Instituição, armazena a avaliação e os relacionamentos de fatores no banco.

A avaliação mantém duas listas:

- **Impactos fixos:** `sobrecarga_academica`, `qualidade_de_sono`, `ansiedade`, `organizacao` e `falta_de_pertencimento`.
- **Fatores auxiliares:** `conteudo`, `colegas`, `professor`, `cansaco`, `atividades`, `provas`, `apresentacao` e `outro`.

A pontuação calculada para cada indicador fixo selecionado é `1 + quantidade de fatores auxiliares escolhidos na mesma avaliação`. Portanto, selecionar `ansiedade` e `professor` gera pontuação **2** para ansiedade naquela avaliação. Se houver três fatores auxiliares selecionados junto com ansiedade, a pontuação será 4. A pontuação bruta e a pontuação normalizada são mantidas separadas no retorno dos indicadores. O percentual do índice geral de bem-estar é o percentual de estudantes classificados como `bem`, acompanhado pela distribuição das quatro categorias. Os indicadores retornam também um mapeamento entre o código usado no detalhamento de turma e o código esperado no panorama institucional (por exemplo, `sobrecarga_academica` → `estresse_academico`).

O cálculo é feito pela API, não por Function, View ou Procedure adicional. Para manter o indicador de acesso noturno exigido no bloco institucional, cada chamada autenticada à Home registra uma abertura em `tbl_historico_acesso_aluno`; aberturas repetidas do mesmo estudante em uma janela de 15 minutos são consolidadas. O app pode enviar `X-Platform` (por exemplo, `android`) para identificar a plataforma. O indicador comportamental `qualidade_sono` considera acessos entre 22h e antes das 6h. O fator selecionado `qualidade_de_sono` continua disponível separadamente como `qualidade_sono_autorrelatada`, sem misturar autorrelato com comportamento de uso.

A API Instituição solicita somente indicadores agregados por turma e período na rota interna:

`GET /v1/bloom/estudante/integracao-instituicao/indicadores/turmas/:idTurma`

Essa rota exige `X-Bloom-Integration-Key`, configurada em `INTEGRACAO_INSTITUICAO_TOKEN`. O mínimo para exibir indicadores é 10 estudantes respondentes e 10 estudantes matriculados. Abaixo desse limite, os valores são suprimidos; os IDs e registros individuais nunca são devolvidos à API de Instituição.

## 8. Armazenamento e mídia

Diários, fotos do perfil, áudio e fotos da avaliação, imagens dos compromissos e capas das anotações usam Azure Blob Storage (ou Azurite em ambiente local). Os arquivos são privados e as URLs são servidas pela própria API de Estudante, com validação de propriedade do estudante.

Configure `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_STORAGE_CONTAINER`, `PUBLIC_API_BASE_URL` e `UPLOAD_MAX_FILE_MB`. A pasta `.azurite/` não é incluída no pacote.

Para evidências de denúncia, os arquivos são encaminhados em multipart à API de Instituição, que deve armazená-los no container institucional e vincular os registros de evidência à denúncia. Isso evita que a equipe institucional dependa de uma URL privada pertencente ao container pessoal do estudante.

## 9. Música — Jamendo

A busca por música permanece integrada à Jamendo, com busca textual, categorias, paginação, licenças e favoritas por estudante. Configure `MUSIC_API_BASE_URL`, `MUSIC_API_SEARCH_PATH`, `MUSIC_API_TOKEN`, `MUSIC_API_TIMEOUT_MS` e `MUSIC_USAGE_MODE`.

`MUSIC_API_TOKEN` deve conter o Client ID da aplicação Jamendo, não o Client Secret. Nesta fase, mantenha `MUSIC_USAGE_MODE=non_commercial`. Os dados de licença da faixa continuam no retorno para o aplicativo apresentar os créditos e respeitar as permissões de download.

## 10. Funcionalidades incluídas

- Autenticação encaminhada à API de Autenticação.
- Home do estudante com blocos independentes.
- Perfil e preferências.
- Vínculo institucional, contexto da instituição e dados de cursos/turmas/grade via API de Instituição.
- Aulas, avaliações, humor, nível de estresse, fatores fixos e auxiliares, fotos e áudio.
- Feed institucional completo: publicações, leitura, curtidas, comentários, respostas, perguntas anônimas e histórico pessoal de perguntas.
- Eventos e participação.
- Redes de apoio, detalhes, distância/contatos devolvidos pela Instituição e avaliações dos estudantes.
- Denúncias, evidências, acompanhamento, identificação voluntária, encerramento e mensagens do chat.
- Diário, calendário pessoal, Pomodoro, anotações, exercícios, gamificação, personalização da capivara, música, notificações e catálogo.

O chat de denúncias utiliza Socket.IO hospedado na API Instituição. O aplicativo Android conecta-se diretamente ao Socket.IO institucional com o access token do estudante; a API Estudante mantém os endpoints REST autenticados para histórico e envio alternativo. Não é necessário iniciar um segundo servidor Socket.IO na API Estudante. Consulte `docs/CHAT_DENUNCIAS_SOCKET_IO.md` para o contrato completo. O chatbot da capivara permanece fora desta versão.

## 11. Testes e limites da validação

```bash
npm run check
npm test
```

Os testes locais verificam sintaxe JavaScript, cálculo de pontuação dos indicadores, estrutura dos módulos e carregamento das rotas sem exigir um banco real. A validação ponta a ponta dos fluxos institucionais depende de executar simultaneamente a API Instituição V3.1, a API de Autenticação, o MySQL e, para mídia, o Azure/Azurite. O chat em tempo real também depende do Socket.IO da API Instituição estar acessível ao aplicativo.

Não considere o gateway institucional funcional apenas porque a API Estudante inicializa: ele precisa ser implantado e configurado nos dois serviços, conforme a documentação de integração.

## 12. Segurança e implantação

- Nunca versionar `.env`, tokens, chaves de integração ou connection strings.
- Em produção, usar HTTPS entre APIs e restringir o acesso do gateway por rede/firewall.
- Rotacionar as chaves de integração e manter segredos diferentes para cada direção.
- Não enviar ao painel institucional dados individuais de humor, diário ou utilização do aplicativo.
- A API Instituição recebe somente indicadores anonimizados e suprimidos quando a amostra é pequena.
"# bloom-api-student" 


## 10. Atualizações V4 — diário, filtros, eventos e comunicados

A V4 mantém os módulos existentes e acrescenta o contrato atualizado do diário:

- `marca_pagina=true` exige `nome_marca_pagina` e `cor_marca_pagina`.
- As únicas cores aceitas em novas gravações são `verde`, `lavanda`, `terra-cota`, `lago`, `ambar` e `rosa`. Hexadecimais não são aceitos. Valores antigos do banco são preservados para não alterar dados históricos.
- O filtro padrão `GET /diarios` aceita `busca`, `data_inicio`, `data_fim`, `periodo`, `id_instituicao`, `humor` e `marcados`.
- Atalhos de período: `hoje`, `esta_semana` e `este_mes`, usando o calendário `America/Sao_Paulo`.
- Os humores permitidos para novas seleções e filtros são `muito_bem`, `bem`, `normal`, `nao_muito_bem` e `sobrecarregado`.
- `GET /diarios/marca-paginas` retorna registros completos: sem parâmetros traz todos os registros marcados; `?cor=verde` filtra por cor; `?nome=Estudos&cor=verde` filtra pelo nome e pela cor.
- `id_instituicao` no diário é opcional e só pode apontar para uma instituição na qual o estudante possua matrícula ativa.

### Migração obrigatória do diário

Faça backup do banco compartilhado e execute `database/migrations/20261126_v4_estudante_diario.sql` sobre a base V3 existente. A migração adiciona duas colunas opcionais, um índice, uma chave estrangeira e atualiza a view `vw_diarios_estudante`. Não execute novamente os scripts de criação/inserts do banco já populado. O endpoint `/health/ready` sinaliza `migracao_diario_v4_aplicada`.

### Eventos pagos e Mercado Pago

A API de Estudante não armazena credenciais do Mercado Pago. O Access Token é exclusivo da API de Instituição V4. Para eventos gratuitos, mantenha `POST /eventos/:id/participacao`. Para evento pago, utilize `POST /eventos/:id/pagamentos` com `Idempotency-Key` e consulte `GET /eventos/:id/pagamentos/:idPagamento`. A mesma chave deve ser reutilizada ao repetir uma tentativa por timeout. Considere a inscrição confirmada somente após o status aprovado informado pela API institucional. Cancelamento continua usando `DELETE /eventos/:id/participacao`, cuja política de reembolso é executada pela API Instituição.

### Comunicados

Comunicados podem não estar associados a um evento. Preserve `evento: null` no retorno do feed. O gerenciamento do vínculo comunicado-evento pertence à API Instituição, não à API do estudante.

O fluxo possui controller e service dedicados em `controller/integracao/pagamentoEventoController.js` e `service/integracao/pagamentoEventoService.js`. O gateway aplica timeout próprio de pelo menos 25 segundos para não encerrar a chamada antes do timeout de 15 segundos do Mercado Pago na API institucional. Consulte `docs/INTEGRACAO_PAGAMENTO_EVENTOS_V4.md`, `docs/ALTERACOES_V4.md` e `docs/COMPATIBILIDADE_API_INSTITUICAO_V4.md`. A coleção Postman das alterações está em `docs/postman-estudante-bloom-v4-atualizacoes.json`.

### Configuração

O `.env.example` inclui somente placeholders. Configure os segredos compartilhados conforme o README da API Instituição V4. Não adicione `MERCADO_PAGO_ACCESS_TOKEN` na API do estudante.


## Protecao biometrica do Diario e integracao com Autenticacao V4

A API de Estudante atua como gateway das rotas biometricas da API de Autenticacao. O Mobile continua enviando o JWT normal no cabecalho `Authorization`; as rotas de login biometrico permanecem publicas, pois ainda nao existe sessao antes da autenticacao.

Rotas do gateway, sob `/autenticacao`:

| Metodo | Rota | Acesso |
|---|---|---|
| POST | `/biometria/dispositivos/desafios` | Estudante autenticado |
| POST | `/biometria/dispositivos` | Estudante autenticado |
| GET | `/biometria/dispositivos` | Estudante autenticado |
| PATCH | `/biometria/dispositivos/:idDispositivo/preferencias` | Estudante autenticado |
| DELETE | `/biometria/dispositivos/:idDispositivo` | Estudante autenticado |
| DELETE | `/biometria/sessoes/atual` | Estudante autenticado |
| POST | `/biometria/desafios/login` | Publica |
| POST | `/biometria/login` | Publica |
| POST | `/biometria/diario/desafios` | Estudante autenticado |
| POST | `/biometria/diario/autorizar` | Estudante autenticado |
| POST | `/biometria/diario/senha` | Estudante autenticado |

### Protecao de rotas do Diario

No aplicativo Android, enviar `X-Platform: android` nas requisicoes. Quando o aluno possuir ao menos um dispositivo biometrico ativo com `diario_habilitado = 1`, todas as rotas `/diarios` exigem tambem `X-Bloom-Diario-Token`, contendo o `diario_access_token` retornado pela API de Autenticacao. O JWT normal continua obrigatorio.

A exigencia tambem se aplica ao download de arquivos em `/arquivos/:nomeArquivo` somente quando o arquivo estiver vinculado a uma foto ou audio do Diario. Arquivos de outros modulos e arquivos institucionais mantem o fluxo atual.

O token do Diario e validado localmente com `JWT_DIARIO_SECRET`, que deve ser identico ao valor da API de Autenticacao V4 e ter pelo menos 32 caracteres. A API valida HS256, issuer, audience, tipo, finalidade, expiracao e correspondencia do usuario. Para `metodo=biometria`, confirma ainda no MySQL que o dispositivo identificado no token continua ativo e com Diario habilitado. Para `metodo=senha`, aceita a autorizacao temporaria emitida apos a revalidacao da senha convencional.

A Web nao envia `X-Platform: android` e preserva o acesso convencional. O Mobile deve enviar esse cabecalho de forma consistente; ele identifica o canal, mas nao substitui o JWT nem a assinatura criptografica da biometria. Sessoes emitidas por login biometrico tambem sao identificadas pelo claim `sid` do JWT validado em `/me`, portanto continuam protegidas mesmo se o cabecalho de plataforma faltar.

### Configuracao obrigatoria

Copie para o `.env` da API de Estudante o mesmo `JWT_DIARIO_SECRET` configurado na API de Autenticacao V4. Nao gere dois valores diferentes e nunca envie esse segredo ao Mobile.

As tres tabelas `tbl_dispositivo_biometrico`, `tbl_desafio_biometrico` e `tbl_sessao_biometrica` devem ser criadas pelo script aditivo que acompanha a API de Autenticacao V4. A API de Estudante nao cria nem altera essas tabelas automaticamente.

O `/health/ready` agora informa `jwt_diario_secret_configurado` e `biometria_estrutura_aplicada`; a prontidao completa exige ambas as dependencias, alem das verificacoes ja existentes.
"# api-estudante-bloom-v4" 
"# api-estudante-bloom-v4" 
