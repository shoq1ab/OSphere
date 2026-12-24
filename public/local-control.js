(() => {
  const select = document.getElementById('local-theme');
  const status = document.getElementById('local-theme-status');
  const activeTv = document.getElementById('active-tv');
  const themes = new Set([...select.options].map(option => option.value));
  const preferenceKey = 'osphere.localControl.theme';
  let requestId = 0;

  function apply(theme, detail = '') {
    if (!themes.has(theme) || theme === 'match') theme = 'cinematic';
    document.body.dataset.localTheme = theme;
    const name = [...select.options].find(option => option.value === theme).textContent;
    status.textContent = detail ? name + '. ' + detail : name;
  }

  async function refreshTheme() {
    const id = ++requestId;
    if (select.value !== 'match') {
      apply(select.value, 'Dashboard only.');
      return;
    }
    const tvId = activeTv.value;
    if (!tvId) {
      apply('cinematic', 'Choose a TV to follow its saved theme.');
      return;
    }
    try {
      const response = await fetch('/api/launcher-layout?tvId=' + encodeURIComponent(tvId));
      if (!response.ok) throw Error('Could not load the saved theme');
      const {layout} = await response.json();
      if (id === requestId && activeTv.value === tvId) apply(layout.theme, 'Matching the saved TV design.');
    } catch {
      if (id === requestId && activeTv.value === tvId) apply('cinematic', 'Saved TV theme unavailable.');
    }
  }

  try {
    const saved = localStorage.getItem(preferenceKey);
    if (themes.has(saved)) select.value = saved;
  } catch {}
  select.addEventListener('change', () => {
    try { localStorage.setItem(preferenceKey, select.value); } catch {}
    refreshTheme();
  });
  const menu = document.querySelector('.local-menu-toggle');
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') === 'true';
    menu.setAttribute('aria-expanded', String(!open));
  });
  document.querySelectorAll('#local-nav button').forEach(button => {
    button.addEventListener('click', () => menu.setAttribute('aria-expanded', 'false'));
  });
  window.OSphereLocalControl = {refreshTheme};
  refreshTheme();
})();
