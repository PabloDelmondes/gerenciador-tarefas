const express = require('express');
const prisma = require('../prisma');
const authMiddleware = require('../authMiddleware');

const router = express.Router();

router.use(authMiddleware);

const STATUS_VALIDOS = ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'];
const PRIORIDADES_VALIDAS = ['BAIXA', 'MEDIA', 'ALTA'];

function normalizarStatus(valor) {
  if (!valor) return null;
  const limpo = String(valor)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');

  if (limpo === 'EM_ANDAMENTO' || limpo === 'ANDAMENTO') return 'EM_ANDAMENTO';
  if (STATUS_VALIDOS.includes(limpo)) return limpo;
  return null;
}

function normalizarPrioridade(valor) {
  if (!valor) return null;
  const limpo = String(valor)
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (PRIORIDADES_VALIDAS.includes(limpo)) return limpo;
  return null;
}

function lerId(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

router.get('/', async (req, res, next) => {
  try {
    const pagina = Math.max(1, Number(req.query.pagina) || 1);
    const limite = Math.min(50, Math.max(1, Number(req.query.limite) || 6));
    const busca = req.query.busca ? String(req.query.busca).trim() : '';
    const ordem = req.query.ordem === 'asc' ? 'asc' : 'desc';
    const camposOrdenacao = ['criadoEm', 'titulo', 'status', 'prioridade'];
    const ordenarPor = camposOrdenacao.includes(req.query.ordenarPor)
      ? req.query.ordenarPor
      : 'criadoEm';

    const where = {
      usuarioId: req.usuario.id,
      projeto: {
        usuarioId: req.usuario.id
      }
    };

    if (req.query.projetoId) {
      const projetoId = lerId(req.query.projetoId);
      if (projetoId) {
        where.projetoId = projetoId;
      }
    }

    const statusFiltro = normalizarStatus(req.query.status);
    if (statusFiltro) {
      where.status = statusFiltro;
    }

    const prioridadeFiltro = normalizarPrioridade(req.query.prioridade);
    if (prioridadeFiltro) {
      where.prioridade = prioridadeFiltro;
    }

    if (busca) {
      where.OR = [
        { titulo: { contains: busca, mode: 'insensitive' } },
        { descricao: { contains: busca, mode: 'insensitive' } }
      ];
    }

    const [total, tarefas] = await Promise.all([
      prisma.tarefa.count({ where }),
      prisma.tarefa.findMany({
        where,
        orderBy: { [ordenarPor]: ordem },
        skip: (pagina - 1) * limite,
        take: limite,
        include: {
          projeto: {
            select: {
              id: true,
              nome: true
            }
          },
          usuario: {
            select: {
              id: true,
              nome: true
            }
          }
        }
      })
    ]);

    return res.status(200).json({
      dados: tarefas,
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
      return res.status(400).json({ erro: 'ID da tarefa inválido.' });
    }

    const tarefa = await prisma.tarefa.findUnique({
      where: { id },
      include: {
        projeto: {
          select: {
            id: true,
            nome: true,
            usuarioId: true
          }
        },
        usuario: {
          select: {
            id: true,
            nome: true
          }
        }
      }
    });

    if (!tarefa) {
      return res.status(404).json({ erro: 'Tarefa não encontrada.' });
    }

    if (tarefa.usuarioId !== req.usuario.id || tarefa.projeto.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado a esta tarefa.' });
    }

    return res.status(200).json({
      ...tarefa,
      projeto: {
        id: tarefa.projeto.id,
        nome: tarefa.projeto.nome
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const titulo = (req.body.titulo || '').trim();
    const descricao = req.body.descricao ? String(req.body.descricao).trim() : '';
    const status = normalizarStatus(req.body.status || 'PENDENTE');
    const prioridade = normalizarPrioridade(req.body.prioridade || 'MEDIA');
    const projetoId = lerId(req.body.projetoId);

    if (titulo.length < 2 || titulo.length > 150) {
      return res.status(400).json({ erro: 'O título deve ter entre 2 e 150 caracteres.' });
    }

    if (descricao.length > 1000) {
      return res.status(400).json({ erro: 'A descrição deve ter no máximo 1000 caracteres.' });
    }

    if (!status) {
      return res.status(400).json({ erro: 'Status inválido.' });
    }

    if (!prioridade) {
      return res.status(400).json({ erro: 'Prioridade inválida.' });
    }

    if (!projetoId) {
      return res.status(400).json({ erro: 'Projeto inválido.' });
    }

    const projetoExiste = await prisma.projeto.findUnique({
      where: { id: projetoId }
    });

    if (!projetoExiste) {
      return res.status(404).json({ erro: 'Projeto informado não encontrado.' });
    }

    if (projetoExiste.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Você só pode criar tarefas em projetos seus.' });
    }

    const tarefa = await prisma.tarefa.create({
      data: {
        titulo,
        descricao: descricao || null,
        status,
        prioridade,
        projetoId,
        usuarioId: req.usuario.id
      },
      include: {
        projeto: {
          select: {
            id: true,
            nome: true
          }
        },
        usuario: {
          select: {
            id: true,
            nome: true
          }
        }
      }
    });

    return res.status(201).json(tarefa);
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID da tarefa inválido.' });
    }

    const titulo = (req.body.titulo || '').trim();
    const descricao = req.body.descricao ? String(req.body.descricao).trim() : '';
    const status = normalizarStatus(req.body.status || 'PENDENTE');
    const prioridade = normalizarPrioridade(req.body.prioridade || 'MEDIA');
    const projetoId = lerId(req.body.projetoId);

    if (titulo.length < 2 || titulo.length > 150) {
      return res.status(400).json({ erro: 'O título deve ter entre 2 e 150 caracteres.' });
    }

    if (descricao.length > 1000) {
      return res.status(400).json({ erro: 'A descrição deve ter no máximo 1000 caracteres.' });
    }

    if (!status) {
      return res.status(400).json({ erro: 'Status inválido.' });
    }

    if (!prioridade) {
      return res.status(400).json({ erro: 'Prioridade inválida.' });
    }

    if (!projetoId) {
      return res.status(400).json({ erro: 'Projeto inválido.' });
    }

    const existente = await prisma.tarefa.findUnique({
      where: { id },
      include: {
        projeto: {
          select: {
            usuarioId: true
          }
        }
      }
    });

    if (!existente) {
      return res.status(404).json({ erro: 'Tarefa não encontrada.' });
    }

    if (existente.usuarioId !== req.usuario.id || existente.projeto.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado para alterar esta tarefa.' });
    }

    const projetoExiste = await prisma.projeto.findUnique({
      where: { id: projetoId }
    });

    if (!projetoExiste) {
      return res.status(404).json({ erro: 'Projeto informado não encontrado.' });
    }

    if (projetoExiste.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Você só pode vincular tarefas a projetos seus.' });
    }

    const tarefa = await prisma.tarefa.update({
      where: { id },
      data: {
        titulo,
        descricao: descricao || null,
        status,
        prioridade,
        projetoId
      },
      include: {
        projeto: {
          select: {
            id: true,
            nome: true
          }
        },
        usuario: {
          select: {
            id: true,
            nome: true
          }
        }
      }
    });

    return res.status(200).json(tarefa);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = lerId(req.params.id);
    if (!id) {
      return res.status(400).json({ erro: 'ID da tarefa inválido.' });
    }

    const existente = await prisma.tarefa.findUnique({
      where: { id },
      include: {
        projeto: {
          select: {
            usuarioId: true
          }
        }
      }
    });

    if (!existente) {
      return res.status(404).json({ erro: 'Tarefa não encontrada.' });
    }

    if (existente.usuarioId !== req.usuario.id || existente.projeto.usuarioId !== req.usuario.id) {
      return res.status(403).json({ erro: 'Acesso negado para excluir esta tarefa.' });
    }

    await prisma.tarefa.delete({ where: { id } });

    return res.status(200).json({
      mensagem: 'Tarefa removida com sucesso.'
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;