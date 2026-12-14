if (!obterToken()) {
  window.location.href = 'index.html';
}

let projetosCache = [];
let tarefasCache = [];
let paginaAtual = 1;
let totalPaginas = 1;

const mensagemGlobal = document.getElementById('mensagem-global');
const nomeUsuarioEl = document.getElementById('nome-usuario');
const btnSair = document.getElementById('btn-sair');

const formProjeto = document.getElementById('form-projeto');
const tituloFormProjeto = document.getElementById('titulo-form-projeto');
const projetoIdInput = document.getElementById('projeto-id');
const projetoNomeInput = document.getElementById('projeto-nome');
const projetoDescricaoInput = document.getElementById('projeto-descricao');
const btnCancelarProjeto = document.getElementById('btn-cancelar-projeto');
const listaProjetosEl = document.getElementById('lista-projetos');

const formTarefa = document.getElementById('form-tarefa');
const tituloFormTarefa = document.getElementById('titulo-form-tarefa');
const tarefaIdInput = document.getElementById('tarefa-id');
const tarefaTituloInput = document.getElementById('tarefa-titulo');
const tarefaProjetoSelect = document.getElementById('tarefa-projeto');
const tarefaDescricaoInput = document.getElementById('tarefa-descricao');
const tarefaStatusSelect = document.getElementById('tarefa-status');
const tarefaPrioridadeSelect = document.getElementById('tarefa-prioridade');
const btnCancelarTarefa = document.getElementById('btn-cancelar-tarefa');
const listaTarefasEl = document.getElementById('lista-tarefas');

const filtroBusca = document.getElementById('filtro-busca');
const filtroProjeto = document.getElementById('filtro-projeto');
const filtroStatus = document.getElementById('filtro-status');
const filtroOrdem = document.getElementById('filtro-ordem');
const btnFiltrar = document.getElementById('btn-filtrar');

const btnPaginaAnterior = document.getElementById('btn-pagina-anterior');
const btnPaginaProxima = document.getElementById('btn-pagina-proxima');
const infoPaginacao = document.getElementById('info-paginacao');

function mostrarAlerta(texto, tipo = 'sucesso') {
  mensagemGlobal.textContent = texto;
  mensagemGlobal.className = `alerta alerta-${tipo}`;
  setTimeout(() => {
    mensagemGlobal.className = 'alerta oculto';
  }, 4500);
}

function formatarStatus(status) {
  const mapa = {
    PENDENTE: { texto: 'Pendente', classe: 'badge-pendente' },
    EM_ANDAMENTO: { texto: 'Em andamento', classe: 'badge-andamento' },
    CONCLUIDA: { texto: 'Concluída', classe: 'badge-concluida' }
  };
  return mapa[status] || { texto: status, classe: 'badge-pendente' };
}

function formatarPrioridade(prioridade) {
  const mapa = {
    BAIXA: { texto: 'BAIXA', classe: 'prioridade-baixa' },
    MEDIA: { texto: 'MEDIA', classe: 'prioridade-media' },
    ALTA: { texto: 'ALTA', classe: 'prioridade-alta' }
  };
  return mapa[prioridade] || { texto: prioridade, classe: 'prioridade-media' };
}

function formatarDataHora(dataIso) {
  if (!dataIso) return 'Sem data';
  const data = new Date(dataIso);
  if (Number.isNaN(data.getTime())) return 'Sem data';

  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function resetarFormProjeto() {
  formProjeto.reset();
  projetoIdInput.value = '';
  tituloFormProjeto.textContent = 'Novo Projeto';
  btnCancelarProjeto.classList.add('oculto');
}

function resetarFormTarefa() {
  formTarefa.reset();
  tarefaIdInput.value = '';
  tarefaPrioridadeSelect.value = 'MEDIA';
  tarefaStatusSelect.value = 'PENDENTE';
  tituloFormTarefa.textContent = 'Nova Tarefa';
  btnCancelarTarefa.classList.add('oculto');
}

function atualizarSelectsProjetos() {
  const selecionadoForm = tarefaProjetoSelect.value;
  const selecionadoFiltro = filtroProjeto.value;

  tarefaProjetoSelect.innerHTML = '<option value="">Selecione um projeto</option>';
  filtroProjeto.innerHTML = '<option value="">Todos os projetos</option>';

  projetosCache.forEach((projeto) => {
    const optForm = document.createElement('option');
    optForm.value = projeto.id;
    optForm.textContent = projeto.nome;
    tarefaProjetoSelect.appendChild(optForm);

    const optFiltro = document.createElement('option');
    optFiltro.value = projeto.id;
    optFiltro.textContent = projeto.nome;
    filtroProjeto.appendChild(optFiltro);
  });

  if (selecionadoForm) tarefaProjetoSelect.value = selecionadoForm;
  if (selecionadoFiltro) filtroProjeto.value = selecionadoFiltro;
}

function renderizarProjetos() {
  if (projetosCache.length === 0) {
    listaProjetosEl.innerHTML = '<p class="vazio">Nenhum projeto cadastrado ainda.</p>';
    return;
  }

  listaProjetosEl.innerHTML = projetosCache
    .map((projeto) => {
      const totalTarefas = projeto._count ? projeto._count.tarefas : 0;
      const criador = projeto.usuario ? projeto.usuario.nome : 'Equipe';
      const dataFormatada = formatarDataHora(projeto.criadoEm || projeto.createdAt);
      return `
        <div class="card-item">
          <div class="card-topo">
            <div>
              <div class="card-titulo">${escaparHtml(projeto.nome)}</div>
              <div class="card-descricao">${escaparHtml(projeto.descricao || 'Sem descrição')}</div>
            </div>
            <div class="card-acoes">
              <button type="button" class="btn btn-secundario btn-pequeno" data-acao="editar-projeto" data-id="${projeto.id}">Editar</button>
              <button type="button" class="btn btn-perigo btn-pequeno" data-acao="excluir-projeto" data-id="${projeto.id}">Excluir</button>
            </div>
          </div>
          <div class="card-meta meta-info">
            <span class="meta-tag">Tarefas: ${totalTarefas}</span>
            <span class="meta-tag">Criado por: ${escaparHtml(criador)}</span>
            <span class="meta-tag">Criado em: ${escaparHtml(dataFormatada)}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderizarTarefas() {
  if (tarefasCache.length === 0) {
    listaTarefasEl.innerHTML = '<p class="vazio">Nenhuma tarefa encontrada.</p>';
    return;
  }

  listaTarefasEl.innerHTML = tarefasCache
    .map((tarefa) => {
      const statusInfo = formatarStatus(tarefa.status);
      const prioridadeInfo = formatarPrioridade(tarefa.prioridade);
      const nomeProjeto = tarefa.projeto ? tarefa.projeto.nome : 'Sem projeto';
      const criador = tarefa.usuario ? tarefa.usuario.nome : 'Equipe';
      const dataFormatada = formatarDataHora(tarefa.criadoEm || tarefa.createdAt);
      return `
        <div class="card-item">
          <div class="card-topo">
            <div>
              <div class="card-titulo">${escaparHtml(tarefa.titulo)}</div>
              <div class="card-descricao">${escaparHtml(tarefa.descricao || 'Sem descrição')}</div>
            </div>
            <div class="card-acoes">
              <button type="button" class="btn btn-secundario btn-pequeno" data-acao="editar-tarefa" data-id="${tarefa.id}">Editar</button>
              <button type="button" class="btn btn-perigo btn-pequeno" data-acao="excluir-tarefa" data-id="${tarefa.id}">Excluir</button>
            </div>
          </div>
          <div class="card-meta meta-info">
            <span class="meta-tag status ${statusInfo.classe}">Status: ${statusInfo.texto}</span>
            <span class="meta-tag prioridade ${prioridadeInfo.classe}">Prioridade: ${escaparHtml(prioridadeInfo.texto)}</span>
            <span class="meta-tag">Projeto: ${escaparHtml(nomeProjeto)}</span>
            <span class="meta-tag">Criado por: ${escaparHtml(criador)}</span>
            <span class="meta-tag">Criado em: ${escaparHtml(dataFormatada)}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

async function carregarPerfil() {
  const dados = await apiRequest('/auth/perfil');
  nomeUsuarioEl.textContent = `Olá, ${dados.usuario.nome}`;
}

async function carregarProjetos() {
  const resposta = await apiRequest('/projetos?limite=50&ordem=desc');
  projetosCache = resposta.dados;
  atualizarSelectsProjetos();
  renderizarProjetos();
}

async function carregarTarefas() {
  const params = new URLSearchParams({
    pagina: String(paginaAtual),
    limite: '6',
    ordem: filtroOrdem.value
  });

  if (filtroBusca.value.trim()) {
    params.append('busca', filtroBusca.value.trim());
  }
  if (filtroProjeto.value) {
    params.append('projetoId', filtroProjeto.value);
  }
  if (filtroStatus.value) {
    params.append('status', filtroStatus.value);
  }

  const resposta = await apiRequest(`/tarefas?${params.toString()}`);
  tarefasCache = resposta.dados;
  paginaAtual = resposta.paginacao.pagina;
  totalPaginas = resposta.paginacao.totalPaginas;

  renderizarTarefas();
  infoPaginacao.textContent = `Página ${paginaAtual} de ${totalPaginas} (${resposta.paginacao.total} itens)`;
  btnPaginaAnterior.disabled = paginaAtual <= 1;
  btnPaginaProxima.disabled = paginaAtual >= totalPaginas;
}

btnSair.addEventListener('click', () => {
  limparSessao();
  window.location.href = 'index.html';
});

btnCancelarProjeto.addEventListener('click', resetarFormProjeto);
btnCancelarTarefa.addEventListener('click', resetarFormTarefa);

formProjeto.addEventListener('submit', async (event) => {
  event.preventDefault();

  const id = projetoIdInput.value;
  const payload = {
    nome: projetoNomeInput.value.trim(),
    descricao: projetoDescricaoInput.value.trim()
  };

  try {
    if (id) {
      await apiRequest(`/projetos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      mostrarAlerta('Projeto atualizado com sucesso.');
    } else {
      await apiRequest('/projetos', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      mostrarAlerta('Projeto criado com sucesso.');
    }

    resetarFormProjeto();
    await carregarProjetos();
    await carregarTarefas();
  } catch (error) {
    mostrarAlerta(error.message, 'erro');
  }
});

formTarefa.addEventListener('submit', async (event) => {
  event.preventDefault();

  const id = tarefaIdInput.value;
  const payload = {
    titulo: tarefaTituloInput.value.trim(),
    descricao: tarefaDescricaoInput.value.trim(),
    status: tarefaStatusSelect.value,
    prioridade: tarefaPrioridadeSelect.value,
    projetoId: Number(tarefaProjetoSelect.value)
  };

  try {
    if (id) {
      await apiRequest(`/tarefas/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      mostrarAlerta('Tarefa atualizada com sucesso.');
    } else {
      await apiRequest('/tarefas', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      mostrarAlerta('Tarefa criada com sucesso.');
    }

    resetarFormTarefa();
    await carregarProjetos();
    await carregarTarefas();
  } catch (error) {
    mostrarAlerta(error.message, 'erro');
  }
});

listaProjetosEl.addEventListener('click', async (event) => {
  const botao = event.target.closest('button');
  if (!botao) return;

  const acao = botao.dataset.acao;
  const id = Number(botao.dataset.id);

  if (acao === 'editar-projeto') {
    const projeto = projetosCache.find((p) => p.id === id);
    if (!projeto) return;

    projetoIdInput.value = projeto.id;
    projetoNomeInput.value = projeto.nome;
    projetoDescricaoInput.value = projeto.descricao || '';
    tituloFormProjeto.textContent = 'Editar Projeto';
    btnCancelarProjeto.classList.remove('oculto');
    projetoNomeInput.focus();
  }

  if (acao === 'excluir-projeto') {
    const confirmado = window.confirm(
      'Deseja excluir este projeto? Todas as tarefas ligadas a ele também serão removidas.'
    );
    if (!confirmado) return;

    try {
      await apiRequest(`/projetos/${id}`, { method: 'DELETE' });
      mostrarAlerta('Projeto excluído com sucesso.');
      await carregarProjetos();
      await carregarTarefas();
    } catch (error) {
      mostrarAlerta(error.message, 'erro');
    }
  }
});

listaTarefasEl.addEventListener('click', async (event) => {
  const botao = event.target.closest('button');
  if (!botao) return;

  const acao = botao.dataset.acao;
  const id = Number(botao.dataset.id);

  if (acao === 'editar-tarefa') {
    const tarefa = tarefasCache.find((t) => t.id === id);
    if (!tarefa) return;

    tarefaIdInput.value = tarefa.id;
    tarefaTituloInput.value = tarefa.titulo;
    tarefaDescricaoInput.value = tarefa.descricao || '';
    tarefaStatusSelect.value = tarefa.status;
    tarefaPrioridadeSelect.value = tarefa.prioridade;
    tarefaProjetoSelect.value = tarefa.projetoId;
    tituloFormTarefa.textContent = 'Editar Tarefa';
    btnCancelarTarefa.classList.remove('oculto');
    tarefaTituloInput.focus();
  }

  if (acao === 'excluir-tarefa') {
    const confirmado = window.confirm('Deseja excluir esta tarefa?');
    if (!confirmado) return;

    try {
      await apiRequest(`/tarefas/${id}`, { method: 'DELETE' });
      mostrarAlerta('Tarefa excluída com sucesso.');
      await carregarProjetos();
      await carregarTarefas();
    } catch (error) {
      mostrarAlerta(error.message, 'erro');
    }
  }
});

btnFiltrar.addEventListener('click', async () => {
  paginaAtual = 1;
  try {
    await carregarTarefas();
  } catch (error) {
    mostrarAlerta(error.message, 'erro');
  }
});

btnPaginaAnterior.addEventListener('click', async () => {
  if (paginaAtual > 1) {
    paginaAtual -= 1;
    await carregarTarefas();
  }
});

btnPaginaProxima.addEventListener('click', async () => {
  if (paginaAtual < totalPaginas) {
    paginaAtual += 1;
    await carregarTarefas();
  }
});

async function inicializar() {
  try {
    await carregarPerfil();
    await carregarProjetos();
    await carregarTarefas();
  } catch (error) {
    if (error.message !== 'Sessão expirada.') {
      mostrarAlerta(error.message, 'erro');
    }
  }
}

inicializar();