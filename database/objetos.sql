-- 1) TRIGGER: registra o histórico sempre que o status de uma tarefa é alterado
CREATE TABLE IF NOT EXISTS auditoria_tarefa (
  id SERIAL PRIMARY KEY,
  tarefa_id INTEGER NOT NULL,
  status_anterior VARCHAR(30),
  status_novo VARCHAR(30),
  alterado_em TIMESTAMP NOT NULL DEFAULT NOW()
);

-- função auxiliar do trigger (no postgres a função precisa existir antes do CREATE TRIGGER)
CREATE OR REPLACE FUNCTION fn_trg_auditar_status_tarefa()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- só grava log se o status mudou mesmo (evita sujar a tabela se atualizar só título/descrição)
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO auditoria_tarefa (tarefa_id, status_anterior, status_novo)
    VALUES (NEW.id, OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;

-- dropa antes pra não dar erro se rodar o script de novo durante testes
DROP TRIGGER IF EXISTS trg_auditar_status_tarefa ON tarefas;

CREATE TRIGGER trg_auditar_status_tarefa
AFTER UPDATE ON tarefas
FOR EACH ROW
EXECUTE FUNCTION fn_trg_auditar_status_tarefa();

-- 2) FUNCTION: retorna a quantidade de tarefas de um usuário (com filtro opcional por status)
CREATE OR REPLACE FUNCTION fn_contar_tarefas_usuario(
  p_usuario_id INTEGER,
  p_status VARCHAR DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_total INTEGER;
BEGIN
  -- aspas duplas são necessárias pq o prisma gera colunas em camelCase no postgres
  IF p_status IS NULL OR p_status = '' THEN
    SELECT COUNT(*)
    INTO v_total
    FROM tarefas
    WHERE "usuarioId" = p_usuario_id;
  ELSE
    SELECT COUNT(*)
    INTO v_total
    FROM tarefas
    WHERE "usuarioId" = p_usuario_id
      AND status = p_status;
  END IF;

  -- garante 0 em vez de NULL caso não tenha nenhuma tarefa
  RETURN COALESCE(v_total, 0);
END;
$$;

-- 3) PROCEDURE: cria um projeto e já insere a tarefa inicial em mais de uma tabela
CREATE OR REPLACE PROCEDURE sp_criar_projeto_com_tarefa_inicial(
  p_usuario_id INTEGER,
  p_nome_projeto VARCHAR,
  p_descricao_projeto TEXT,
  p_titulo_tarefa VARCHAR
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_projeto_id INTEGER;
BEGIN
  -- se vier string vazia na descrição, salva NULL; RETURNING id pega o id gerado pro projeto
  INSERT INTO projetos (nome, descricao, "usuarioId")
  VALUES (p_nome_projeto, NULLIF(p_descricao_projeto, ''), p_usuario_id)
  RETURNING id INTO v_projeto_id;

  -- já cria a primeira tarefa vinculada ao projeto recém-criado
  INSERT INTO tarefas (titulo, descricao, status, prioridade, "projetoId", "usuarioId", "atualizadoEm")
  VALUES (
    p_titulo_tarefa,
    'Tarefa inicial criada automaticamente com o projeto.',
    'PENDENTE',
    'MEDIA',
    v_projeto_id,
    p_usuario_id,
    NOW()
  );
END;
$$;