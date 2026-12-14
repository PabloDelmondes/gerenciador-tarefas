if (obterToken()) {
  window.location.href = 'dashboard.html';
}

const tabLogin = document.getElementById('tab-login');
const tabCadastro = document.getElementById('tab-cadastro');
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const mensagemAuth = document.getElementById('mensagem-auth');

function exibirMensagem(texto, tipo = 'erro') {
  mensagemAuth.textContent = texto;
  mensagemAuth.className = `alerta alerta-${tipo}`;
}

function ocultarMensagem() {
  mensagemAuth.className = 'alerta oculto';
  mensagemAuth.textContent = '';
}

const params = new URLSearchParams(window.location.search);
if (params.get('erro') === 'sessao_expirada') {
  exibirMensagem('Sua sessão expirou ou o token é inválido. Faça login novamente.', 'erro');
}

tabLogin.addEventListener('click', () => {
  ocultarMensagem();
  tabLogin.classList.add('active');
  tabCadastro.classList.remove('active');
  formLogin.classList.remove('oculto');
  formCadastro.classList.add('oculto');
});

tabCadastro.addEventListener('click', () => {
  ocultarMensagem();
  tabCadastro.classList.add('active');
  tabLogin.classList.remove('active');
  formCadastro.classList.remove('oculto');
  formLogin.classList.add('oculto');
});

formLogin.addEventListener('submit', async (event) => {
  event.preventDefault();
  ocultarMensagem();

  const email = document.getElementById('login-email').value.trim();
  const senha = document.getElementById('login-senha').value;

  try {
    const dados = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha })
    });

    salvarSessao(dados.token, dados.usuario);
    window.location.href = 'dashboard.html';
  } catch (error) {
    exibirMensagem(error.message, 'erro');
  }
});

formCadastro.addEventListener('submit', async (event) => {
  event.preventDefault();
  ocultarMensagem();

  const nome = document.getElementById('cadastro-nome').value.trim();
  const email = document.getElementById('cadastro-email').value.trim();
  const senha = document.getElementById('cadastro-senha').value;

  try {
    await apiRequest('/auth/cadastro', {
      method: 'POST',
      body: JSON.stringify({ nome, email, senha })
    });

    formCadastro.reset();
    tabLogin.click();
    exibirMensagem('Conta criada com sucesso. Faça login para entrar.', 'sucesso');
  } catch (error) {
    exibirMensagem(error.message, 'erro');
  }
});
