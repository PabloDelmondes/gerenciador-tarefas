document.addEventListener('DOMContentLoaded', () => {
  const toggleSwitch = document.querySelector('.theme-switch input[type="checkbox"]');
  const themeLabel = document.querySelector('.theme-label');

  if (!toggleSwitch) return;

  function aplicarTema(modo) {
    const isDark = modo === 'dark';
    document.body.classList.toggle('dark-mode', isDark);
    toggleSwitch.checked = isDark;
    if (themeLabel) {
      themeLabel.textContent = isDark ? 'Modo Claro' : 'Modo Escuro';
    }
  }

  const temaSalvo = localStorage.getItem('theme') || 'light';
  aplicarTema(temaSalvo);

  toggleSwitch.addEventListener('change', (e) => {
    const novoTema = e.target.checked ? 'dark' : 'light';
    localStorage.setItem('theme', novoTema);
    aplicarTema(novoTema);
  });
});