/* On-TV Appearance — remote-friendly, no root or Mac service required.
 * A device-local preference is deliberately separate from Home Studio's published layout.
 * ES5-compatible runtime for older LG CX/webOS browser engines.
 */
(function () {
 'use strict';
 if(window.OSphereProfiles&&!window.OSphereProfiles.adult())return;
 var trigger = document.getElementById('appearance-open');
 if (!trigger) return;
 var themes = [
  { id: 'cinematic', name: 'Cinematic Glass', subtitle: 'Floating glass · Premium cinema', tone: 'cinema' },
  { id: 'easy-read', name: 'Easy Read', subtitle: 'Large labels · High contrast', tone: 'easy-read' },
  { id: 'contrast', name: 'High Contrast', subtitle: 'Pure black · Yellow focus', tone: 'contrast' },
  { id: 'minimal', name: 'Minimal OLED', subtitle: 'Near-black · Pure contrast', tone: 'minimal' },
  { id: 'glass', name: 'Ambient Glass', subtitle: 'Airy layers · Warm daylight', tone: 'glass' },
  { id: 'entertainment', name: 'Monochrome Luxe', subtitle: 'Silver glass · Editorial finish', tone: 'entertainment' },
  { id: 'neon', name: 'Neon Pulse Gaming', subtitle: 'Magenta and cyan · Focus energy', tone: 'neon' },
  { id: 'retro', name: 'Retro Future', subtitle: 'Synthwave sunsets · Modern nostalgia', tone: 'retro' },
  { id: 'family', name: 'Family Hub', subtitle: 'Welcoming · Bright glass', tone: 'family' },
  { id: 'osphere-tv', name: 'Cinematic', subtitle: 'Warm sunset glass', tone: 'osphere-tv' },
  { id: 'osphere-tv-minimal', name: 'Minimal OLED', subtitle: 'Pure black and silver', tone: 'minimal' },
  { id: 'osphere-tv-glass', name: 'Ambient Glass', subtitle: 'Cool teal glass', tone: 'glass' },
  { id: 'osphere-tv-neon', name: 'Neon Pulse', subtitle: 'Cyan and magenta', tone: 'neon' },
  { id: 'osphere-tv-family', name: 'Family Hub', subtitle: 'Warm peach and lilac', tone: 'family' },
  { id: 'osphere-minimal-ember', name: 'Ember Drift', subtitle: 'Vermilion and midnight blue', tone: 'minimal-ember' },
  { id: 'osphere-minimal', name: 'Liquid Horizon', subtitle: 'Blue mountain lake', tone: 'minimal-liquid' },
  { id: 'osphere-minimal-white', name: 'Pure White', subtitle: 'Warm ivory', tone: 'minimal-white' },
  { id: 'osphere-minimal-obsidian', name: 'Obsidian', subtitle: 'Black and silver', tone: 'minimal-obsidian' },
  { id: 'osphere-minimal-spatial', name: 'Spatial Flow', subtitle: 'Violet and cyan', tone: 'minimal-spatial' }
 ];
 var key = 'osphere-theme-override-v1';
 var columns = 3;
 var saved = '';
 try { saved = window.localStorage.getItem(key) || ''; } catch (e) {}
 var cfg = window.OSPHERE_LAYOUT || {};
 var published = themeExists(cfg.theme) ? cfg.theme : 'cinematic';
 var current = themeExists(saved) ? saved : published;
 var overlay = null;
 var cards = [];
 var visibleCards = [];
 var familyButtons = [];
 var family = familyOf(current);
 var grid = null;
 var reset = null;
 var close = null;
 var active = false;
 var previousFocus = null;
 function familyOf(id) {
  return id.indexOf('osphere-minimal')===0?'minimal':id.indexOf('osphere-tv')===0?'tv':'os';
 }
 function selectFamily(value) {
  family = value;
  for (var i = 0; i < familyButtons.length; i++) {
   var isSelected = familyButtons[i].getAttribute('data-family') === family;
   familyButtons[i].setAttribute('aria-selected', String(isSelected));
   familyButtons[i].tabIndex = isSelected ? 0 : -1;
   if (isSelected) grid.setAttribute('aria-labelledby', familyButtons[i].id);
  }
  visibleCards = cards.filter(function(card) {
   card.hidden = familyOf(card.getAttribute('data-theme')) !== family;
   return !card.hidden;
  });
 }
 function themeExists(id) {
  for (var i = 0; i < themes.length; i++) if (themes[i].id === id) return true;
  return false;
 }
 function make(tag, klass, value) {
  var el = document.createElement(tag);
  if (klass) el.className = klass;
  if (value) el.textContent = value;
  return el;
 }
 function createPanel() {
  overlay = make('div', 'appearance-overlay');
  overlay.id = 'appearance-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'appearance-heading');
  overlay.hidden = true;
  var panel = make('div', 'appearance-panel');
  var topline = make('div', 'appearance-topline');
  var crumb = make('div', 'appearance-eyebrow', 'OSPHERE HOME  /  SETTINGS  /  APPEARANCE');
  close = make('button', 'appearance-close', '✕  Close');
  close.type = 'button';
  close.id = 'appearance-close';
  close.onclick = closePanel;
  topline.appendChild(crumb);
  topline.appendChild(close);
  panel.appendChild(topline);
  var heading = make('h2', '', 'Make the screen yours');
  heading.id = 'appearance-heading';
  panel.appendChild(heading);
  var families = make('div', 'appearance-families');
  families.setAttribute('role', 'tablist');
  families.setAttribute('aria-label', 'Launcher layout');
  var layouts={tv:'OSphere TV',os:'OSphere OS',minimal:'OSphere Minimal'};
  ['tv','os','minimal'].forEach(function(value) {
   var button = make('button', 'appearance-family', layouts[value]);
   button.type = 'button';
   button.id = 'appearance-family-' + value;
   button.setAttribute('data-family', value);
   button.setAttribute('role', 'tab');
   button.setAttribute('aria-controls', 'appearance-choices');
   button.onclick = function() { selectFamily(value); };
   familyButtons.push(button);
   families.appendChild(button);
  });
  panel.appendChild(families);
  grid = make('div', 'appearance-choices');
  grid.id = 'appearance-choices';
  grid.setAttribute('role', 'tabpanel');
  for (var i = 0; i < themes.length; i++) {
   var t = themes[i];
   var btn = make('button', 'appearance-choice appearance-tone-' + t.tone);
   btn.type = 'button';
   btn.setAttribute('data-theme', t.id);
   btn.setAttribute('aria-label', 'Switch to ' + t.name);
   var scene = make('span', 'appearance-swatch');
   scene.appendChild(make('span', 'appearance-swatch-highlight'));
   scene.appendChild(make('span', 'appearance-swatch-tiles'));
   btn.appendChild(scene);
   var copy = make('span', 'appearance-choice-copy');
   copy.appendChild(make('strong', '', t.name));
   copy.appendChild(make('small', '', t.subtitle));
   btn.appendChild(copy);
   var marker = make('span', 'appearance-selected', '✓ Active');
   marker.setAttribute('aria-hidden', 'true');
   btn.appendChild(marker);
   btn.onclick = (function (themeId) { return function () { choose(themeId); }; })(t.id);
   cards.push(btn);
   grid.appendChild(btn);
  }
  panel.appendChild(grid);
  var footer = make('div', 'appearance-bottom');
  reset = make('button', 'appearance-reset', '↶  Use published design');
  reset.type = 'button';
  reset.onclick = function () { choose(''); };
  footer.appendChild(reset);
  footer.appendChild(make('span', 'appearance-tip', 'Use ◀ ▶ ▲ ▼ to choose · OK to apply · Back to close'));
  panel.appendChild(footer);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
 }
 function refreshSelected() {
  for (var i = 0; i < cards.length; i++) {
   var chosen = cards[i].getAttribute('data-theme') === current;
   cards[i].className = cards[i].className.replace(/\s?is-selected/g, '') + (chosen ? ' is-selected' : '');
   cards[i].setAttribute('aria-pressed', chosen ? 'true' : 'false');
  }
  if (reset) reset.disabled = !saved;
 }
 function openPanel() {
  var setup = document.getElementById('profiles-setup');
  if (setup && !setup.hidden) return;
  var pair = document.getElementById('jf-pair-overlay');
  if (pair && pair.style.display === 'flex') return;
  if (!overlay) createPanel();
  refreshSelected();
  selectFamily(familyOf(current));
  previousFocus = document.activeElement;
  overlay.hidden = false;
  active = true;
  document.body.className += ' appearance-active';
  var selected = 0;
  for (var i = 0; i < visibleCards.length; i++) if (visibleCards[i].getAttribute('data-theme') === current) selected = i;
  visibleCards[selected].focus();
 }
 function closePanel() {
  if (!active) return;
  active = false;
  overlay.hidden = true;
  document.body.className = document.body.className.replace(/\s?appearance-active/g, '');
  if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  else trigger.focus();
 }
 function choose(value) {
  try {
   if (value) window.localStorage.setItem(key, value);
   else window.localStorage.removeItem(key);
  } catch (e) {
   var tip = overlay.querySelector('.appearance-tip');
   if (tip) tip.textContent = 'This TV cannot save appearance preferences. Check browser storage settings.';
   return;
  }
  // Reload is intentional: the existing single-pass launcher composes theme
  // classes at startup; reloading avoids orphaned styles and focus listeners.
  if(window.OSphereProfiles)window.OSphereProfiles.reloadAdult();
  else window.location.reload();
 }
 function mediaOpen() {
  var feature = document.getElementById('jellyfin-feature');
  return feature && feature.style.display !== 'none';
 }
 function firstApp() { return document.querySelector('.grid .tile'); }
 function goDown() {
  var hero = document.getElementById('jf-open');
  if (mediaOpen() && hero) hero.focus();
  else { var app = firstApp(); if (app) app.focus(); }
 }
 function navigate(e) {
  var keyname = e.key || '';
  var keycode = e.keyCode;
  var arrow = keyname.indexOf('Arrow') === 0;
  var back = keyname === 'Escape' || keyname === 'Backspace' || keycode === 461;
  if (active) {
   if (back) { e.preventDefault(); e.stopImmediatePropagation(); closePanel(); return; }
   if (!arrow) return; // Enter activates the focused native button.
   e.preventDefault();
   e.stopImmediatePropagation();
   var focus = document.activeElement;
   var lastRow = Math.floor((visibleCards.length - 1) / columns) * columns;
   var familyIndex = familyButtons.indexOf(focus);
   var activeFamily = familyButtons.filter(function(button){return button.getAttribute('data-family')===family;})[0];
   if (familyIndex >= 0) {
    if (keyname === 'ArrowUp') close.focus();
    else if (keyname === 'ArrowDown') visibleCards[0].focus();
    else {
     var nextFamily = familyButtons[Math.max(0,Math.min(familyButtons.length-1,familyIndex+(keyname==='ArrowLeft'?-1:1)))];
     selectFamily(nextFamily.getAttribute('data-family'));
     nextFamily.focus();
    }
    return;
   }
   if (focus === reset) {
    if (keyname === 'ArrowUp' || keyname === 'ArrowLeft') visibleCards[lastRow].focus();
    return;
   }
   if (focus === close) {
    if (keyname === 'ArrowDown' || keyname === 'ArrowLeft') activeFamily.focus();
    return;
   }
   var index = visibleCards.indexOf(focus);
   if (index < 0) { visibleCards[0].focus(); return; }
   var next = index;
   if (keyname === 'ArrowLeft') next = Math.max(index - 1, 0);
   if (keyname === 'ArrowRight') next = Math.min(index + 1, visibleCards.length - 1);
   if (keyname === 'ArrowUp') {
    if (index < columns) { activeFamily.focus(); return; }
    next = index - columns;
   }
   if (keyname === 'ArrowDown') {
    if (index >= lastRow) { if (!reset.disabled) reset.focus(); return; }
    next = Math.min(index + columns, visibleCards.length - 1);
   }
   visibleCards[next].focus();
   return;
  }
  // Blue remote key is a shortcut where LG passes color keys to web apps.
  if (keycode === 406 || keyname === 'ColorF3') {
   e.preventDefault(); e.stopImmediatePropagation(); openPanel(); return;
  }
  if (window.OSPHERE_APP_ONLY||document.body.className.indexOf('theme-easy-read') >= 0) return;
  if (document.activeElement === trigger && (keyname === 'ArrowDown' || keyname === 'ArrowLeft')) {
   e.preventDefault(); e.stopImmediatePropagation(); goDown(); return;
  }
  var heroButton = document.getElementById('jf-open');
  if (keyname === 'ArrowUp' && heroButton && document.activeElement === heroButton) {
   e.preventDefault(); e.stopImmediatePropagation(); trigger.focus(); return;
  }
  if (keyname === 'ArrowUp' && !mediaOpen() && document.activeElement && document.activeElement.className &&
      typeof document.activeElement.className === 'string' && document.activeElement.className.indexOf('tile ') >= 0) {
   e.preventDefault(); e.stopImmediatePropagation(); trigger.focus();
  }
 }
 trigger.onclick = openPanel;
 document.addEventListener('keydown', navigate, true);
 window.OSphereAppearance = { open: openPanel, close: closePanel, getTheme: function () { return current; } };
})();
