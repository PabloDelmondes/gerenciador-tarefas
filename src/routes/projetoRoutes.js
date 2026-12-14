const express = require('express');
const prisma = require('../prisma');
const authMiddleware = require('../authMiddleware');

const router = express.Router();

router.use(authMiddleware);

function lerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

// deixei /resumo e /com-tarefa-inicial antes de /:id pro express não achar que "resumo" é um id
router.get('/resumo', async (req, res, next) => {
  try {
    const usuarioId = Number(req.usuario.id);

    // tem que forçar o cast aqui senão o postgres reclama que não acha a função (erro 42883)
    const resultado = await prisma.$queryRaw`
      SELECT fn_contar_tarefas_usuario(${usuarioId}::integer, ${null}::varchar) AS total_tarefas
    `;
    const totalTarefas = Number(resultado[0]?.total_tarefas || 0);

    return res.status(200).json({ totalTarefas });
  } catch (error) {
    return next(error);
  }
});

router.post('/com-tarefa-inicial', async (req, res, next) => {
  try {
    const usuarioId = Number(req.usuario.id);
    const nome = (req.body.nome || '').trim();
    const descricao = req.body.descricao ? String(req.body.descricao).trim() : '';
    const tituloTarefaInicial = (req.body.tituloTarefaInicial || '').trim();

    if (nome.length < 3 || nome.length > 120) {
      return res.status(400).json({ erro: 'O nome do projeto deve ter entre 3 e 120 caracteres.' });
    }

    if (descricao.length > 500) {
      return res.status(400).json({ erro: 'A descrição deve ter no máximo 500 caracteres.' });
    }

    if (tituloTarefaInicial.length < 2 || tituloTarefaInicial.length > 150) {
      return res.status(400).json({ erro: 'O título da tarefa inicial deve ter entre 2 e 150 caracteres.' });
    }

    // chama a procedure que já cria o projeto e a primeira tarefa direto no banco
    // os casts evitam o erro 42883 pq o prisma manda bigint/text por padrão
    await prisma.$executeRaw`
      CALL sp_criar_projeto_com_tarefa_inicial(
        ${usuarioId}::integer,
        ${nome}::varchar,
        ${descricao}::text,
        ${tituloTarefaInicial}::varchar
      )
    `;

    return res.status(201).json({
      mensagem: 'Projeto e tarefa inicial criados com sucesso.'
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const pagina = Math.max(1, Number(req.query.pagina) || 1);
    const limite = Math.min(50, Math.max(1, Number(req.query.limite) || 10));
    const busca = req.query.busca ? String(req.query.busca).trim() : '';
    const ordem = req.query.ordem === 'asc' ? 'asc' : 'desc';
    const ordenarPor = req.query.ordenarPor === 'nome' ? 'nome' : 'criadoEm';

    const where = {
      usuarioId: req.usuario.id
    };

    if (busca) {
      where.OR = [
        { nome: { contains: busca, mode: 'insensitive' } },
        { descricao: { contains: busca, mode: 'insensitive' } }
      ];
    }

    const [total, projetos] = await Promise.all([
      prisma.projeto.count({ where }),
      prisma.projeto.findMany({
        where,
        orderBy: { [ordenarPor]: ordem },
        skip: (pagina - 1) * limite,
        take: limite,
        include: {
          usuario: {
            select: {
              id: true,
              nome: true
            }
          },
          _count: {
            select: {
              tarefas: true
            }
          }
        }
      })
    ]);

    return res.status(200).json({
      dados: projetos,
      paginacao: {
        total,
        pagina,
        limite,
        totalPaginas: Math.max(1, Math.ceil(total / limite))
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID do projeto inválido.' });
    }

    const projeto = await prisma.projeto.findUnique({
      where: { id },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true
          }
        },
        tarefas: {
          orderBy: { criadoEm: 'desc' }
        }
      }
    });

    if (!projeto) {
      return res.status(404).json({ erro: 'Projeto não encontrado.' });
    }

    if (projeto.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado a este projeto.' });
    }

    return res.status(200).json(projeto);
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const nome = (req.body.nome || '').trim();
    const descricao = req.body.descricao ? String(req.body.descricao).trim() : '';

    if (nome.length < 3 || nome.length > 120) {
      return res.status(400).json({ erro: 'O nome do projeto deve ter entre 3 e 120 caracteres.' });
    }

    if (descricao.length > 500) {
      return res.status(400).json({ erro: 'A descrição deve ter no máximo 500 caracteres.' });
    }

    const projeto = await prisma.projeto.create({
      data: {
        nome,
        descricao: descricao || null,
        usuarioId: req.usuario.id
      },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true
          }
        },
        _count: {
          select: {
            tarefas: true
          }
        }
      }
    });

    return res.status(201).json(projeto);
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID do projeto inválido.' });
    }

    const nome = (req.body.nome || '').trim();
    const descricao = req.body.descricao ? String(req.body.descricao).trim() : '';

    if (nome.length < 3 || nome.length > 120) {
      return res.status(400).json({ erro: 'O nome do projeto deve ter entre 3 e 120 caracteres.' });
    }

    if (descricao.length > 500) {
      return res.status(400).json({ erro: 'A descrição deve ter no máximo 500 caracteres.' });
    }

    const existente = await prisma.projeto.findUnique({ where: { id } });

    if (!existente) {
      return res.status(404).json({ erro: 'Projeto não encontrado.' });
    }

    if (existente.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado para alterar este projeto.' });
    }

    const projeto = await prisma.projeto.update({
      where: { id },
      data: {
        nome,
        descricao: descricao || null
      },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true
          }
        },
        _count: {
          select: {
            tarefas: true
          }
        }
      }
    });

    return res.status(200).json(projeto);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID do projeto inválido.' });
    }

    const existente = await prisma.projeto.findUnique({ where: { id } });

    if (!existente) {
      return res.status(404).json({ erro: 'Projeto não encontrado.' });
    }

    if (existente.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado para excluir este projeto.' });
    }

    await prisma.projeto.delete({ where: { id } });

    return res.status(200).json({
      mensagem: 'Projeto removido com sucesso.'
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;