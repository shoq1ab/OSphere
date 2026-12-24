/* Set up & install: a guided, step-by-step path from "new computer" to
 * "OSphere Home running on the TV". Every TV change still goes through the
 * existing confirmed endpoints; this file only orchestrates and explains. */
(() => {
  const $ = id => document.getElementById(id);
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const root = $('setup-wizard');
  if (!root) return;

  const STEPS = [
    {id: 'computer', title: 'Your computer', short: 'Check this computer has LG’s tools'},
    {id: 'tv', title: 'Find your TV', short: 'Pick the TV on your network'},
    {id: 'devmode', title: 'Developer Mode', short: 'Turn it on with the TV remote'},
    {id: 'pair', title: 'Pair', short: 'Type the passphrase from the TV'},
    {id: 'build', title: 'Build', short: 'Make the OSphere Home app file'},
    {id: 'install', title: 'Install', short: 'Send it to the TV'},
    {id: 'verify', title: 'Check & keep it running', short: 'Confirm it opens and watch the timer'},
  ];
  const LABEL = {idle: 'Not started', busy: 'Checking…', ok: 'Done', fail: 'Needs attention', skip: 'Skipped'};
  const state = {step: 0, status: {}, doctor: null, readiness: null, found: null, build: null, install: null, session: null, busy: false, tvId: ''};

  // ---------- API helpers ----------
  async function request(path, payload, method) {
    const options = payload === undefined && method !== 'POST' ? {} : {method: method || 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(payload || {})};
    const response = await fetch(path, options);
    let json = {};
    try { json = await response.json(); } catch {}
    if (!response.ok) throw Object.assign(Error(json.error || 'Request failed'), {help: json.help || null});
    return json;
  }
  // Long TV tasks go through the dashboard task monitor so Cancel works.
  function task(path, payload) {
    const run = () => request(path, payload || {}, 'POST');
    return window.OSphereTaskMonitor?.track ? window.OSphereTaskMonitor.track(run) : run();
  }
  async function explain(error) {
    if (error?.help) return {...error.help, detail: error.message};
    try { return await request('/api/setup/explain', {error: String(error?.message || error)}); }
    catch { return {title: 'Something went wrong', message: String(error?.message || error), steps: ['Try again.']}; }
  }

  // ---------- current TV ----------
  const activeSelect = $('active-tv');
  const currentTv = () => {
    const id = activeSelect?.value || '';
    const option = activeSelect && [...activeSelect.options].find(o => o.value === id);
    return id ? {id, label: option ? option.textContent : 'Selected TV'} : null;
  };
  activeSelect?.addEventListener('change', () => {
    if (state.tvId !== (activeSelect.value || '')) { resetTvState(); if (root.classList.contains('active')) render(); }
    refreshSessionBanner();
  });
  function resetTvState() {
    state.tvId = activeSelect?.value || '';
    state.readiness = null; state.build = null; state.install = null; state.session = null; state.passDraft = ''; state.pairError = null; state.sessionNote = ''; state.verifyError = null; state.tvError = null;
    for (const id of ['tv', 'devmode', 'pair', 'build', 'install', 'verify']) delete state.status[id];
    if (state.tvId) state.status.tv = 'ok';
  }

  // ---------- rendering primitives ----------
  function statusLine(kind, text) { const p = make('p', text, 'connection-status ' + ({ok: 'online', fail: 'offline', busy: 'waiting'}[kind] || '')); p.setAttribute('role', 'status'); return p; }
  function helpCard(help) {
    const box = make('div', undefined, 'wizard-help');
    box.setAttribute('role', 'alert');
    box.append(make('strong', help.title || 'Something went wrong'));
    if (help.message) box.append(make('p', help.message));
    if (help.steps?.length) { const ol = make('ol'); for (const s of help.steps) ol.append(make('li', s)); box.append(make('span', 'How to fix it', 'wizard-help-label'), ol); }
    if (help.detail) { const d = make('details'); d.append(make('summary', 'Technical details'), make('pre', help.detail)); box.append(d); }
    return box;
  }
  function checkRow(ok, label, detail, fix, state) {
    const row = make('li', undefined, 'wizard-check ' + (state || (ok ? 'ok' : 'fail')));
    row.append(make('span', state === 'skip' ? '–' : ok ? '✓' : '!', 'wizard-check-mark'));
    const text = make('div');
    text.append(make('strong', label));
    if (detail) text.append(make('small', detail));
    if (fix) text.append(make('small', fix, 'wizard-fix'));
    row.append(text);
    return row;
  }
  function button(text, onClick, primary) {
    const b = make('button', text, 'button' + (primary ? ' primary' : ''));
    b.type = 'button';
    b.onclick = async () => {
      if (state.busy) return;
      state.busy = true; b.disabled = true;
      try { await onClick(); } finally { state.busy = false; b.disabled = false; }
    };
    return b;
  }
  function copyable(command) {
    const wrap = make('div', undefined, 'wizard-command');
    const code = make('code', command);
    const copy = make('button', 'Copy', 'button'); copy.type = 'button';
    copy.onclick = async () => { try { await navigator.clipboard.writeText(command); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select and copy'; } setTimeout(() => { copy.textContent = 'Copy'; }, 1800); };
    wrap.append(code, copy);
    return wrap;
  }

  // ---------- step bodies ----------
  async function runDoctor() {
    state.status.computer = 'busy'; render();
    try {
      state.doctor = await request('/api/setup/doctor');
      state.status.computer = state.doctor.ready ? 'ok' : 'fail';
    } catch (e) { state.doctor = {error: await explain(e)}; state.status.computer = 'fail'; }
    render();
  }
  function renderComputer(body, actions) {
    body.append(make('p', 'OSphere uses LG’s free developer tools on this computer to build and install the TV app. Nothing is installed on the TV in this step.'));
    const d = state.doctor;
    if (!d) body.append(statusLine('busy', 'Checking this computer…'));
    else if (d.error) body.append(helpCard(d.error));
    else {
      const list = make('ul', undefined, 'wizard-checks');
      for (const c of d.checks) list.append(checkRow(c.ok, c.label, c.detail, c.fix, !c.ok && !c.required ? 'warn' : ''));
      body.append(list);
      if (d.missingTools?.length) {
        body.append(make('p', 'Install LG’s tools: open ' + (navigator.platform.startsWith('Win') ? 'PowerShell' : 'Terminal') + ', paste this, press Enter, then close the window, reopen it and restart OSphere.'));
        body.append(copyable(d.installCommand));
        body.append(make('p', 'No Node.js? Download the LTS installer from nodejs.org first.', 'muted'));
      }
      body.append(statusLine(d.ready ? 'ok' : 'fail', d.ready ? 'This computer is ready.' : 'Fix the items marked “!” and select Check again.'));
    }
    actions.append(button('Check again', runDoctor));
    if (d?.ready) actions.append(button('Next: find your TV', () => go(1), true));
    else if (d) actions.append(button('Continue anyway', () => go(1)));
  }

  async function discover() {
    state.found = {busy: true}; render();
    try { const r = await task('/api/discover'); state.found = {devices: r.devices || [], note: r.note}; }
    catch (e) { state.found = {error: await explain(e)}; }
    render();
  }
  async function addTv(host, name) {
    try {
      const r = await request('/api/tvs', {host, name});
      if (typeof syncRegisteredTvs === 'function') await syncRegisteredTvs(host); // eslint-disable-line no-undef
      else if (activeSelect) { activeSelect.append(new Option(name, r.tv.id)); activeSelect.value = r.tv.id; activeSelect.dispatchEvent(new Event('change')); }
      resetTvState(); state.status.tv = 'ok'; render();
    } catch (e) { state.tvError = await explain(e); render(); }
  }
  function useExisting(host) {
    const option = activeSelect && [...activeSelect.options].find(o => o.textContent.includes(host));
    if (option) { activeSelect.value = option.value; activeSelect.dispatchEvent(new Event('change')); }
  }
  function renderTv(body, actions) {
    const tv = currentTv();
    if (tv) {
      body.append(statusLine('ok', 'Using ' + tv.label + '. To set up a different TV, pick it in Current TV at the top, or add one below.'));
    } else body.append(make('p', 'Turn the TV on, make sure it’s on the same Wi-Fi or router as this computer, then search.'));
    const f = state.found;
    if (f?.busy) body.append(statusLine('busy', 'Searching your network… this takes about 5 seconds.'));
    else if (f?.error) body.append(helpCard(f.error));
    else if (f?.devices) {
      if (!f.devices.length) body.append(statusLine('fail', 'No LG TVs answered. Some TVs stay quiet: type the IP address below instead.'));
      const list = make('ul', undefined, 'wizard-found');
      f.devices.forEach(d => {
        const row = make('li');
        const text = make('div');
        text.append(make('strong', 'LG TV at ' + d.host), make('small', (d.reachable ? 'Answering now' : 'Seen, but not answering right now') + (d.registered ? ' · already in My TVs' : '')));
        row.append(text);
        if (d.registered) row.append(button('Use this TV', () => useExisting(d.host)));
        else row.append(button('Add this TV', () => addTv(d.host, 'LG TV ' + d.host)));
        list.append(row);
      });
      body.append(list);
      if (f.devices.length > 1) body.append(make('p', 'Not sure which is yours? On the TV, open Settings → All Settings → General (or Connection) → Network → your connection and compare the IP Address.', 'muted'));
    }
    const manual = make('details', undefined, 'wizard-manual');
    if (!f?.devices?.length && f && !f.busy) manual.open = true;
    manual.append(make('summary', 'Add a TV by its IP address'));
    const host = make('input'); host.type = 'text'; host.placeholder = 'e.g. 192.168.1.42'; host.setAttribute('aria-label', 'TV IP address');
    const name = make('input'); name.type = 'text'; name.maxLength = 48; name.value = 'Living Room TV'; name.setAttribute('aria-label', 'TV name');
    const l1 = make('label', 'TV IP address'); l1.append(host);
    const l2 = make('label', 'Name'); l2.append(name);
    const where = make('p', 'Find it on the TV: Settings → All Settings → General (or Connection) → Network → Wi-Fi or Wired connection → IP Address.', 'muted');
    manual.append(l1, l2, where, button('Add TV', () => addTv(host.value.trim(), name.value.trim() || 'LG TV')));
    body.append(manual);
    if (state.tvError) body.append(helpCard(state.tvError));
    actions.append(button(f ? 'Search again' : 'Search my network', discover));
    if (tv) actions.append(button('Next: Developer Mode', () => go(2), true));
  }

  async function checkTv(stepId) {
    const tv = currentTv(); if (!tv) return;
    state.status[stepId] = 'busy'; render();
    try {
      state.readiness = await request('/api/setup/check-tv', {tvId: tv.id});
      state.session = state.readiness.session;
      const s = state.readiness.steps;
      state.status.devmode = s.network.state === 'ok' && s.devMode.state === 'ok' ? 'ok' : 'fail';
      if (s.pairing.state === 'ok') state.status.pair = 'ok';
      else if (stepId === 'pair') state.status.pair = 'fail';
    } catch (e) { state.readiness = {error: await explain(e)}; state.status[stepId] = 'fail'; }
    render(); refreshSessionBanner();
  }
  function readinessList(ids) {
    const r = state.readiness;
    if (!r) return null;
    if (r.error) return helpCard(r.error);
    const wrap = make('div');
    const list = make('ul', undefined, 'wizard-checks');
    for (const id of ids) { const s = r.steps[id]; list.append(checkRow(s.state === 'ok', s.title, s.detail, null, s.state === 'skip' ? 'skip' : '')); }
    wrap.append(list);
    const failing = ids.map(id => r.steps[id]).find(s => s.state === 'fail' && s.help);
    if (failing) wrap.append(helpCard(failing.help));
    return wrap;
  }
  function renderDevMode(body, actions) {
    body.append(make('p', 'LG Developer Mode is LG’s free, official way to add your own apps. It doesn’t root or modify the TV. You do this once per TV with the remote.'));
    const ol = make('ol', undefined, 'wizard-steps');
    for (const [t, d] of [
      ['Create a free LG developer account', 'On your phone or computer, go to webostv.developer.lge.com and sign up. Use the same LG account email you’ll type on the TV.'],
      ['Install the Developer Mode app', 'On the TV, open the LG Content Store (Apps), search for “Developer Mode” and install it.'],
      ['Sign in and turn Dev Mode Status ON', 'Open Developer Mode, sign in, switch Dev Mode Status ON and let the TV restart.'],
      ['Turn Key Server ON', 'Open Developer Mode again and switch Key Server ON. Leave this screen open for the next step.'],
    ]) { const li = make('li'); li.append(make('strong', t), make('small', d)); ol.append(li); }
    body.append(ol);
    const link = make('a', 'LG’s official Developer Mode guide ↗'); link.href = 'https://webostv.developer.lge.com/develop/getting-started/developer-mode-app'; link.target = '_blank'; link.rel = 'noopener noreferrer';
    body.append(link);
    const list = readinessList(['network', 'devMode', 'keyServer']);
    if (state.status.devmode === 'busy') body.append(statusLine('busy', 'Checking the TV…'));
    else if (list) body.append(list);
    actions.append(button(state.readiness ? 'Check again' : 'Check Developer Mode', () => checkTv('devmode'), !state.readiness));
    if (state.status.devmode === 'ok') actions.append(button('Next: pair', () => go(3), true));
  }

  async function pair(passphrase) {
    const tv = currentTv(); if (!tv) return;
    state.pairError = null; state.status.pair = 'busy'; render();
    try { await task('/api/launcher/pair-developer', {tvId: tv.id, passphrase}); }
    catch (e) { state.pairError = await explain(e); }
    await checkTv('pair');
  }
  function renderPair(body, actions) {
    const s = state.readiness?.steps;
    const paired = s?.pairing.state === 'ok';
    if (paired) body.append(statusLine('ok', 'This computer is paired with the TV. You can go straight to Build.'));
    body.append(make('p', 'On the TV, in the Developer Mode app with Key Server ON, you’ll see a Passphrase: six letters and numbers. Type it here exactly as shown — capitals matter.'));
    const input = make('input'); input.type = 'text'; input.maxLength = 6; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = 'e.g. A1B2C3'; input.className = 'wizard-passphrase'; input.id = 'wizard-passphrase';
    // Checks re-render this step; keep what the user typed (memory only, never saved).
    input.value = state.passDraft || '';
    input.oninput = () => { state.passDraft = input.value; };
    if (state.passFocused) setTimeout(() => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); });
    input.onfocus = () => { state.passFocused = true; };
    input.onblur = () => { state.passFocused = false; };
    const label = make('label', 'Passphrase from the TV'); label.append(input);
    body.append(label);
    const hint = make('p', '', 'muted'); body.append(hint);
    const pairButton = button('Pair with TV', async () => {
      const value = input.value.trim();
      if (!/^[A-Za-z0-9]{6}$/.test(value)) { hint.textContent = 'The passphrase is exactly six letters or numbers.'; input.focus(); return; }
      state.passDraft = ''; state.passFocused = false;
      await pair(value);
    }, !paired);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') pairButton.click(); });
    if (state.status.pair === 'busy') body.append(statusLine('busy', 'Pairing… if the TV asks to allow the connection, accept it with the remote.'));
    if (state.pairError) body.append(helpCard(state.pairError));
    const list = readinessList(['keyServer', 'connection', 'pairing']);
    if (list && state.status.pair !== 'busy') body.append(list);
    actions.append(pairButton, button('Check pairing', () => checkTv('pair')));
    if (paired) actions.append(button('Next: build', () => go(4), true));
  }

  async function build() {
    const tv = currentTv(); if (!tv) return;
    state.status.build = 'busy'; state.build = null; render();
    try { state.build = await task('/api/build-launcher', {tvId: tv.id}); state.status.build = 'ok'; state.install = null; delete state.status.install; }
    catch (e) { state.build = {error: await explain(e)}; state.status.build = 'fail'; }
    render();
  }
  function renderBuild(body, actions) {
    body.append(make('p', 'OSphere packs your saved Home design for this TV into an app file. If you haven’t designed anything yet, you’ll get the default layout — you can change it later and build again.'));
    const b = state.build;
    if (state.status.build === 'busy') body.append(statusLine('busy', 'Building… this usually takes under a minute.'));
    else if (b?.error) body.append(helpCard(b.error));
    else if (b?.built) {
      body.append(statusLine('ok', 'Built ' + b.package + ' for ' + b.tv + '.'));
      const list = make('ul', undefined, 'wizard-checks');
      list.append(checkRow(true, 'Package checked', 'Version ' + b.verified.version + ', ' + b.verified.files + ' files.'));
      list.append(checkRow(b.inventoryCount !== null, b.inventoryCount !== null ? 'Includes ' + b.inventoryCount + ' apps from your last TV scan' : 'No TV scan yet', b.inventoryCount !== null ? '' : 'OSphere Home can still ask the TV for its apps when you open All Apps. For a packaged list too, run Scan TV on Overview and build again.', null, b.inventoryCount !== null ? '' : 'warn'));
      body.append(list);
    }
    actions.append(button(b?.built ? 'Build again' : 'Build OSphere Home', build, !b?.built));
    const design = make('button', 'Customize design first', 'button'); design.type = 'button';
    design.onclick = () => { if (typeof tab === 'function') tab('home-designer', {focus: true}); }; // eslint-disable-line no-undef
    actions.append(design);
    if (b?.built) actions.append(button('Next: install', () => go(5), true));
  }

  async function install() {
    const tv = currentTv(); if (!tv || !state.build?.buildId) return;
    state.status.install = 'busy'; state.install = null; render();
    try {
      state.install = await task('/api/install-launcher', {tvId: tv.id, buildId: state.build.buildId, confirm: 'INSTALL_OLED_LAUNCHER:' + tv.id});
      state.status.install = 'ok'; state.status.verify = state.install.verification?.state === 'verified' ? 'ok' : undefined;
    } catch (e) { state.install = {error: await explain(e)}; state.status.install = 'fail'; }
    render();
  }
  const VERIFY_TEXT = {
    verified: ['ok', 'OSphere Home is installed and the version matches.'],
    different: ['fail', 'The TV reports a different version. Build and install again.'],
    unreported: ['ok', 'OSphere Home is installed (the TV didn’t report its version).'],
    absent: ['fail', 'The TV doesn’t list OSphere Home. Install again, then restart the TV if it still doesn’t appear.'],
    unavailable: ['', 'Couldn’t read the TV’s app list. Look for OSphere Home in the TV’s Apps.'],
  };
  function renderInstall(body, actions) {
    const tv = currentTv();
    if (!state.build?.buildId) {
      body.append(statusLine('fail', 'Build the app first.'));
      actions.append(button('Go to Build', () => go(4), true));
      return;
    }
    body.append(make('p', 'This sends OSphere Home to ' + (tv?.label || 'the TV') + ' using Developer Mode. Your TV’s own Home screen, apps and settings stay as they are.'));
    const i = state.install;
    if (state.status.install === 'busy') body.append(statusLine('busy', 'Installing… keep the TV on. This can take a minute.'));
    else if (i?.error) body.append(helpCard(i.error));
    else if (i?.installed) {
      const [kind, text] = VERIFY_TEXT[i.verification?.state] || VERIFY_TEXT.unavailable;
      body.append(statusLine(kind || 'busy', text));
    }
    const confirmLabel = make('label', undefined, 'wizard-confirm');
    const box = make('input'); box.type = 'checkbox';
    confirmLabel.append(box, document.createTextNode(' Install this OSphere Home build on ' + (tv?.label || 'the selected TV') + '.'));
    body.append(confirmLabel);
    const go5 = button(i?.installed ? 'Install again' : 'Install on TV', async () => {
      if (!box.checked) { state.install = {error: {title: 'Please confirm first', message: 'Installing changes the TV, so OSphere asks you to confirm.', steps: ['Tick the box above, then select Install on TV.']}}; render(); return; }
      await install();
    }, !i?.installed);
    actions.append(go5);
    if (i?.installed) actions.append(button('Next: check it works', () => go(6), true));
  }

  async function verifyInstalled() {
    const tv = currentTv(); if (!tv) return;
    state.status.verify = 'busy'; render();
    try {
      const v = await task('/api/launcher/check-installed', {tvId: tv.id});
      state.install = {...(state.install || {}), installed: true, verification: v};
      state.status.verify = ['verified', 'unreported'].includes(v.state) ? 'ok' : 'fail';
    } catch (e) { state.verifyError = await explain(e); state.status.verify = 'fail'; }
    render();
  }
  async function loadSession() {
    const tv = currentTv(); if (!tv) { state.session = null; return; }
    try { state.session = (await request('/api/setup/session?tvId=' + encodeURIComponent(tv.id))).session; } catch { state.session = null; }
  }
  function sessionCard() {
    const s = state.session;
    const card = make('div', undefined, 'wizard-session ' + (s?.state || 'unknown'));
    card.append(make('strong', s?.title || 'Developer Mode time left'));
    if (s?.message) card.append(make('p', s.message));
    if (s?.steps?.length) { const ol = make('ol'); for (const t of s.steps) ol.append(make('li', t)); card.append(ol); }
    const hours = make('input'); hours.type = 'number'; hours.min = '0'; hours.max = '1000'; hours.step = '1'; hours.placeholder = 'e.g. 999';
    hours.setAttribute('aria-label', 'Hours left shown on the TV');
    const label = make('label', 'Hours left shown on the TV (Remain Session)'); label.append(hours);
    const tv = currentTv();
    const note = make('p', '', 'muted');
    const row = make('div', undefined, 'actions');
    row.append(button('Save hours', async () => {
      const n = Number(hours.value);
      if (hours.value === '' || !Number.isFinite(n) || n < 0 || n > 1000) { note.textContent = 'Type the hours number from Remain Session, for example 999 from 999:12:30.'; return; }
      try { state.session = (await request('/api/setup/session', {tvId: tv.id, hoursLeft: Math.floor(n)})).session; render(); refreshSessionBanner(); }
      catch (e) { note.textContent = (await explain(e)).message; }
    }));
    row.append(button('Ask LG for time left', async () => {
      note.textContent = 'Asking the TV and LG’s server…';
      try {
        const r = await request('/api/setup/session/check', {tvId: tv.id});
        state.session = r.session;
        state.sessionNote = r.checked ? 'Updated from LG just now.' : (r.reason?.title + '. ' + (r.reason?.steps || []).join(' '));
        render(); refreshSessionBanner();
      } catch (e) { note.textContent = (await explain(e)).message; }
    }));
    if (state.sessionNote) note.textContent = state.sessionNote;
    card.append(label, row, note, make('small', 'Ask LG reads the session ID from the TV and sends it only to LG’s developer server, the same check the Developer Mode app makes. Nothing is saved except the time left.', 'muted'));
    return card;
  }
  function renderVerify(body, actions) {
    const v = state.install?.verification;
    if (state.status.verify === 'busy') body.append(statusLine('busy', 'Asking the TV which apps are installed…'));
    else if (state.verifyError) body.append(helpCard(state.verifyError));
    else if (v) { const [kind, text] = VERIFY_TEXT[v.state] || VERIFY_TEXT.unavailable; body.append(statusLine(kind || 'busy', text)); }
    const ol = make('ol', undefined, 'wizard-steps');
    for (const [t, d] of [
      ['Open it on the TV', 'Press the Home button, open Apps (or scroll the app bar) and choose OSphere Home.'],
      ['Check the version', 'On supported remotes, press 0 three times quickly to show the launcher version.'],
      ['Keep Developer Mode running', 'Apps installed with Developer Mode can disappear when its timer runs out. Track it below.'],
    ]) { const li = make('li'); li.append(make('strong', t), make('small', d)); ol.append(li); }
    body.append(ol, sessionCard());
    actions.append(button('Check it’s installed', verifyInstalled, !v));
  }

  const RENDER = {computer: renderComputer, tv: renderTv, devmode: renderDevMode, pair: renderPair, build: renderBuild, install: renderInstall, verify: renderVerify};
  const NEEDS_TV = new Set(['devmode', 'pair', 'build', 'install', 'verify']);

  function render() {
    root.replaceChildren();
    const intro = make('div', undefined, 'card wizard-intro');
    intro.append(make('h2', 'Get OSphere Home onto your TV'), make('p', 'Seven short steps. OSphere checks each one for you and tells you exactly what to do if something isn’t right. Your TV’s own Home screen and settings are not changed.'));
    root.append(intro);
    const layout = make('div', undefined, 'wizard-layout');
    const nav = make('ol', undefined, 'wizard-nav');
    nav.setAttribute('aria-label', 'Setup steps');
    STEPS.forEach((s, i) => {
      const li = make('li');
      const b = make('button', undefined, 'wizard-nav-item' + (i === state.step ? ' current' : ''));
      b.type = 'button';
      if (i === state.step) b.setAttribute('aria-current', 'step');
      const st = state.status[s.id] || 'idle';
      b.append(make('span', String(i + 1), 'wizard-num ' + st), make('span', s.title, 'wizard-nav-title'), make('small', LABEL[st], 'wizard-nav-state ' + st));
      b.onclick = () => go(i);
      li.append(b); nav.append(li);
    });
    const panel = make('div', undefined, 'card wizard-panel');
    const step = STEPS[state.step];
    const heading = make('h2', 'Step ' + (state.step + 1) + ' · ' + step.title); heading.tabIndex = -1; heading.id = 'wizard-heading';
    panel.append(heading, make('p', step.short, 'muted'));
    const body = make('div', undefined, 'wizard-body');
    const actions = make('div', undefined, 'actions');
    if (NEEDS_TV.has(step.id) && !currentTv()) {
      body.append(statusLine('fail', 'Choose or add a TV first.'));
      actions.append(button('Go to Find your TV', () => go(1), true));
    } else RENDER[step.id](body, actions);
    if (state.step > 0) { const back = make('button', 'Back', 'button wizard-back'); back.type = 'button'; back.onclick = () => go(state.step - 1); actions.prepend(back); }
    panel.append(body, actions);
    layout.append(nav, panel);
    root.append(layout);
  }

  function go(index, {focus = true} = {}) {
    state.step = Math.max(0, Math.min(STEPS.length - 1, index));
    const id = STEPS[state.step].id;
    render();
    if (focus) $('wizard-heading')?.focus();
    if (id === 'computer' && !state.doctor) runDoctor();
    if ((id === 'devmode' || id === 'pair') && !state.readiness && currentTv()) checkTv(id);
    if (id === 'verify' && !state.session) loadSession().then(render);
  }

  // ---------- Developer Mode expiry banner (all pages) ----------
  let banner = null, bannerTv = '';
  async function refreshSessionBanner() {
    const tv = currentTv();
    if (!banner) {
      banner = make('div', undefined, 'wizard-banner'); banner.hidden = true; banner.setAttribute('role', 'status');
      document.querySelector('.local-header')?.after(banner);
    }
    if (!tv) { banner.hidden = true; return; }
    bannerTv = tv.id;
    let session = state.tvId === tv.id && state.session ? state.session : null;
    if (!session) { try { session = (await request('/api/setup/session?tvId=' + encodeURIComponent(tv.id))).session; } catch { session = null; } }
    if (bannerTv !== tv.id) return;
    if (!session || !['soon', 'urgent', 'expired'].includes(session.state)) { banner.hidden = true; return; }
    banner.className = 'wizard-banner ' + session.state;
    banner.replaceChildren(make('strong', session.title), make('span', ' ' + session.message + ' '));
    const open = make('button', 'How to extend', 'button'); open.type = 'button';
    open.onclick = () => { if (typeof tab === 'function') tab('setup-wizard', {focus: true}); go(6); }; // eslint-disable-line no-undef
    banner.append(open);
    banner.hidden = false;
  }

  window.OSphereSetupWizard = {
    open() { if (state.tvId !== (activeSelect?.value || '')) resetTvState(); go(state.step, {focus: false}); },
    goTo(id) { const i = STEPS.findIndex(s => s.id === id); if (i >= 0) go(i); },
    refreshSessionBanner,
  };
  resetTvState();
  // The TV list loads asynchronously; check the banner once it has settled.
  setTimeout(refreshSessionBanner, 1500);
})();
