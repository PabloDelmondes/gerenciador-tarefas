# Gerenciador de Tarefas

Aplicação web e API REST em Node.js, Express, Prisma ORM e PostgreSQL para organizar projetos e tarefas por usuário, com interface em `public/` e regras executadas diretamente no banco via PL/pgSQL (`trigger`, `function` e `procedure`).

## Como usar a aplicação

### 1. Subir o ambiente
1. Instale as dependências:
   ```bash
   npm install
   ```
2. Configure o `.env` com `DATABASE_URL` apontando para o PostgreSQL e sua chave JWT.
3. Aplique as migrações do Prisma e crie os objetos do banco (`auditoria_tarefa`, trigger, function e procedure):
   ```bash
   npx prisma migrate deploy
   psql "$DATABASE_URL" -f database/objetos.sql
   ```
4. Inicie o servidor:
   ```bash
   npm run dev
   ```
5. Acesse `http://localhost:3000` no navegador para usar a interface web ou use o Thunder Client / curl para testar a API.

### 2. Fluxo de uso no dia a dia

- **Entrar na conta:** faça login com `email` e `senha` em `POST /api/auth/login` (ou pela tela da aplicação) para obter o token JWT. Nas chamadas diretas à API, envie `Authorization: Bearer <seu_token>`.
- **Criar projeto já com tarefa inicial:** use `POST /api/projetos/com-tarefa-inicial` enviando `nome`, `descricao` (opcional) e `tituloTarefaInicial`. A procedure `sp_criar_projeto_com_tarefa_inicial` grava o projeto em `projetos` e já cria a primeira tarefa em `tarefas` com status `PENDENTE` e prioridade `MEDIA`.
- **Consultar quantidade de tarefas do usuário:** chame `GET /api/projetos/resumo`, que executa a função `fn_contar_tarefas_usuario` via `prisma.$queryRaw` e retorna `{ "totalTarefas": <numero> }`.
- **Gerenciar projetos e tarefas:**
  - Liste, filtre e pagine seus projetos em `GET /api/projetos` (com `pagina`, `limite`, `busca`, `ordenarPor` e `ordem`).
  - Veja um projeto específico e suas tarefas em `GET /api/projetos/:id`.
  - Crie projetos simples em `POST /api/projetos`, edite em `PUT /api/projetos/:id` ou remova em `DELETE /api/projetos/:id`.
  - Gerencie as tarefas pelas rotas em `/api/tarefas`.
- **Acompanhar mudanças de status (auditoria):** sempre que o `status` de uma tarefa for alterado (ex.: de `PENDENTE` para `CONCLUIDA`), o trigger `trg_auditar_status_tarefa` registra automaticamente em `auditoria_tarefa` o `tarefa_id`, `status_anterior`, `status_novo` e `alterado_em`.

## Exemplos rápidos de requisição

### Login
```http
POST http://localhost:3000/api/auth/login
Content-Type: application/json

{
  "email": "usuario@exemplo.com",
  "senha": "sua-senha"
}
```

### Criar projeto com tarefa inicial
```http
POST http://localhost:3000/api/projetos/com-tarefa-inicial
Authorization: Bearer SEU_TOKEN
Content-Type: application/json

{
  "nome": "Projeto Integrador",
  "descricao": "Entrega final da disciplina",
  "tituloTarefaInicial": "Revisar documentação"
}
```

### Consultar resumo de tarefas
```http
GET http://localhost:3000/api/projetos/resumo
Authorization: Bearer SEU_TOKEN
```

## Estrutura do projeto

```text
gerenciador-tarefas/
├── database/
│   └── objetos.sql          # Tabela auditoria_tarefa, trigger, function e procedure
├── public/                  # Arquivos estáticos / interface web
├── src/
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── projetoRoutes.js
│   │   └── tarefaRoutes.js
│   ├── authMiddleware.js
│   ├── prisma.js
│   └── server.js
├── .env
├── package.json
└── README.md
```