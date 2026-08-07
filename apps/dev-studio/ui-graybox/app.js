const shell = document.querySelector('.studio-shell');
const book = document.querySelector('.book');
const screens = [...document.querySelectorAll('[data-screen]')];
const links = [...document.querySelectorAll('[data-target]')];
const sceneTitle = document.querySelector('#sceneTitle');
const viewportReadout = document.querySelector('#viewportReadout');
const annotationToggle = document.querySelector('#annotationToggle');
const focusToggle = document.querySelector('#focusToggle');
const drawer = document.querySelector('[data-overlay="drawer"]');
const modal = document.querySelector('[data-overlay="modal"]');
const drawerTitle = document.querySelector('#drawerTitle');
const statusToast = document.querySelector('.status-toast');
let returnFocusTo = null;
let toastTimer;

const screenIds = new Set(screens.map((screen) => screen.dataset.screen));

function activateScreen(id) {
  if (!screenIds.has(id)) return;
  if (book) book.dataset.activeScreen = id;
  for (const screen of screens) screen.classList.toggle('is-active', screen.dataset.screen === id);
  for (const link of links) link.classList.toggle('is-active', link.dataset.target === id);
  const active = screens.find((screen) => screen.dataset.screen === id);
  if (sceneTitle && active?.dataset.title) sceneTitle.textContent = active.dataset.title;
  const url = new URL(window.location.href);
  url.searchParams.set('screen', id);
  window.history.replaceState({}, '', url);
}

function setFocus(enabled) {
  if (!shell || !focusToggle) return;
  shell.dataset.focus = String(enabled);
  focusToggle.textContent = enabled ? '返回开发导航' : '仅看玩家画面';
  const url = new URL(window.location.href);
  if (enabled) url.searchParams.set('focus', '1');
  else url.searchParams.delete('focus');
  window.history.replaceState({}, '', url);
}

function setAnnotations(enabled) {
  if (!shell || !annotationToggle) return;
  shell.dataset.annotations = String(enabled);
  annotationToggle.textContent = enabled ? '隐藏标注' : '显示标注';
  const url = new URL(window.location.href);
  if (enabled) url.searchParams.delete('annotations');
  else url.searchParams.set('annotations', '0');
  window.history.replaceState({}, '', url);
}

function closeOverlays() {
  if (drawer) drawer.hidden = true;
  if (modal) modal.hidden = true;
  returnFocusTo?.focus();
  returnFocusTo = null;
}

function openDrawer(title) {
  if (!drawer || !drawerTitle) return;
  returnFocusTo = document.activeElement;
  closeOverlays();
  returnFocusTo = document.activeElement;
  drawerTitle.textContent = title;
  drawer.hidden = false;
  drawer.querySelector('button')?.focus();
}

function openModal() {
  if (!modal) return;
  const previousFocus = document.activeElement;
  closeOverlays();
  returnFocusTo = previousFocus;
  modal.hidden = false;
  modal.querySelector('button')?.focus();
}

function updateViewport() {
  if (viewportReadout) viewportReadout.textContent = `${window.innerWidth} × ${window.innerHeight}`;
}

function showStatus(message) {
  if (!statusToast) return;
  window.clearTimeout(toastTimer);
  statusToast.textContent = message;
  statusToast.hidden = false;
  toastTimer = window.setTimeout(() => {
    statusToast.hidden = true;
  }, 2600);
}

for (const link of links) link.addEventListener('click', () => activateScreen(link.dataset.target));

document.addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'open-progress') openDrawer('当前职责');
  if (action === 'open-codex') openDrawer('人物志');
  if (action === 'open-system') openModal();
  if (action === 'close-overlay') closeOverlays();
  if (action === 'back') showStatus('灰阶行为：返回章节目录；正式实现将恢复目录焦点。');
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!drawer?.hidden || !modal?.hidden) closeOverlays();
  else openModal();
});

annotationToggle?.addEventListener('click', () =>
  setAnnotations(shell?.dataset.annotations !== 'true'),
);
focusToggle?.addEventListener('click', () => setFocus(shell?.dataset.focus !== 'true'));
window.addEventListener('resize', updateViewport);

const params = new URLSearchParams(window.location.search);
activateScreen(params.get('screen') ?? 'chapter-opening');
setFocus(params.get('focus') === '1');
setAnnotations(params.get('annotations') !== '0');
updateViewport();
/* global document, URL, URLSearchParams, window */
