const API_URL = '/api';

function obterToken() {
  return localStorage.getItem('token');
}

function salvarSessao(token, usuario) {
  localStorage.setItem('token', token);
  localStorage.setItem('usuario', JSON.stringify(usuario));
}

function limparSessao() {
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
}

function escaparHtml(texto) {
  if (!texto) return '';
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function apiRequest(endpoint, options = {}) {
  const token = obterToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resposta = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers
  });

  const dados = await resposta.json().catch(() => ({}));

  if (
    resposta.status === 401 &&
    !endpoint.startsWith('/auth/login') &&
    !endpoint.startsWith('/auth/cadastro')
  ) {
    limparSessao();
    window.location.href = 'index.html?erro=sessao_expirada';
    throw new Error('Sessão expirada.');
  }

  if (!resposta.ok) {
    if (Array.isArray(dados.detalhes) && dados.detalhes.length > 0) {
      const lista = dados.detalhes.map((d) => d.mensagem).join(' ');
      throw new Error(`${dados.erro || 'Erro de validação.'} ${lista}`);
    }
    throw new Error(dados.erro || 'Ocorreu um erro na requisição.');
  }

  return dados;
}
