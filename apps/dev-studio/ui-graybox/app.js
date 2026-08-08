import {
  baseDialogueHistory,
  defaultStateByScreen,
  dialogueFixtures,
  openingFixtures,
  resultFixtures,
  stateGroups,
} from './representative-fixtures.js';

const shell = document.querySelector('.studio-shell');
const book = document.querySelector('.book');
const screens = [...document.querySelectorAll('[data-screen]')];
const links = [...document.querySelectorAll('[data-target]')];
const directionLinks = [...document.querySelectorAll('[data-direction]')];
const sceneTitle = document.querySelector('#sceneTitle');
const viewportReadout = document.querySelector('#viewportReadout');
const annotationToggle = document.querySelector('#annotationToggle');
const focusToggle = document.querySelector('#focusToggle');
const directionSummary = document.querySelector('#directionSummary');
const stateNav = document.querySelector('#stateNav');
const drawer = document.querySelector('[data-overlay="drawer"]');
const modal = document.querySelector('[data-overlay="modal"]');
const leaveConfirm = document.querySelector('[data-overlay="leave-confirm"]');
const drawerTitle = document.querySelector('#drawerTitle');
const drawerBody = document.querySelector('#drawerBody');
const statusToast = document.querySelector('.status-toast');
const backButton = document.querySelector('[data-action="back"]');
const chapterGoalButton = document.querySelector('#chapterGoalButton');
const dialogueInput = document.querySelector('#dialogueInput');
const dialogueCount = document.querySelector('#dialogueCount');
const dialogueHint = document.querySelector('#dialogueInputHint');
const dialogueStatus = document.querySelector('#dialogueStatus');
const dialogueHistory = document.querySelector('#dialogueHistory');
const dialogueRecovery = document.querySelector('#dialogueRecovery');
const sendDialogueButton = document.querySelector('#sendDialogueButton');
const cancelDialogueButton = document.querySelector('#cancelDialogueButton');

const screenIds = new Set(screens.map((screen) => screen.dataset.screen));
const overlayFocus = new Map();
let activeScreen = 'chapter-opening';
let activeState = 'opening-default';
let currentDialogueSpec = dialogueFixtures['dialogue-input'];
let selectedIntent = '';
let composing = false;
let pendingDialogueDraft = '';
let toastTimer;
let stateTimer;

const directionCopy = {
  a: 'A 清朗册页：已确认方向的保留对照，不在本轮直接覆盖。',
  b: 'B 首轮对照：仅保留编号、界格和因果分区作为局部参考。',
  c: 'C 明朗绘册：监督者意见实验版，强调明亮亲和、右侧书签、断墨页边与大图无中线。',
};

function setUrlParam(name, value) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.replaceState({}, '', url);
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

function setFocusMode(enabled) {
  if (!shell || !focusToggle) return;
  shell.dataset.focus = String(enabled);
  focusToggle.textContent = enabled ? '返回开发导航' : '仅看玩家画面';
  setUrlParam('focus', enabled ? '1' : '');
}

function setAnnotations(enabled) {
  if (!shell || !annotationToggle) return;
  shell.dataset.annotations = String(enabled);
  annotationToggle.textContent = enabled ? '隐藏标注' : '显示标注';
  setUrlParam('annotations', enabled ? '' : '0');
}

function setDirection(direction) {
  if (!shell || !(direction in directionCopy)) return;
  shell.dataset.visualDirection = direction;
  for (const link of directionLinks) {
    const active = link.dataset.direction === direction;
    link.classList.toggle('is-active', active);
    link.setAttribute('aria-pressed', String(active));
  }
  if (directionSummary) directionSummary.textContent = directionCopy[direction];
  setUrlParam('direction', direction);
}

function visibleOverlay() {
  return [leaveConfirm, modal, drawer].find((overlay) => overlay && !overlay.hidden) ?? null;
}

function closeOverlay(overlay, restoreFocus = true) {
  if (!overlay || overlay.hidden) return;
  overlay.hidden = true;
  const returnTo = overlayFocus.get(overlay);
  overlayFocus.delete(overlay);
  if (restoreFocus && returnTo instanceof HTMLElement && !returnTo.hidden) returnTo.focus();
}

function closeAllOverlays(restoreFocus = false) {
  for (const overlay of [leaveConfirm, modal, drawer]) closeOverlay(overlay, restoreFocus);
}

function openOverlay(overlay, trigger, initialSelector = 'button') {
  if (!overlay) return;
  closeAllOverlays(false);
  overlayFocus.set(overlay, trigger ?? document.activeElement);
  overlay.hidden = false;
  window.requestAnimationFrame(() => overlay.querySelector(initialSelector)?.focus());
}

function appendList(container, items) {
  const list = document.createElement('ul');
  for (const item of items) {
    const row = document.createElement('li');
    row.textContent = item;
    list.append(row);
  }
  container.append(list);
}

function openDrawer(title, kind, trigger) {
  if (!drawer || !drawerTitle || !drawerBody) return;
  drawerTitle.textContent = title;
  drawerBody.replaceChildren();
  const intro = document.createElement('p');
  if (kind === 'goal') {
    intro.textContent = '从眼前职责开始积累条件。博望坡胜利是努力目标，并非固定结果。';
    drawerBody.append(intro);
    appendList(drawerBody, [
      '核验情报，不把猜测写成事实',
      '建立人物信任，但不替他人作出承诺',
      '为传令、协同与撤路准备可靠条件',
    ]);
  } else if (kind === 'codex') {
    intro.textContent = '这里只展示玩家当前已经知道的人物信息，不公开隐藏信念、阈值或未来决定。';
    drawerBody.append(intro);
    appendList(drawerBody, ['山中客：初次试探，尚无承诺', '刘备：寄身新野，仍在求贤与立足']);
  } else {
    intro.textContent = '当前职责来自已确认剧情，不显示隐藏阈值或未来分支。';
    drawerBody.append(intro);
    appendList(drawerBody, ['保护主公与来意书', '核验山路与回程安排', '只传递已经核验的事实']);
  }
  openOverlay(drawer, trigger);
}

function openSystem(trigger) {
  openOverlay(modal, trigger);
}

function openLeaveConfirm(trigger = backButton) {
  openOverlay(leaveConfirm, trigger, '[data-initial-focus]');
}

function renderStateNav(screen, state) {
  if (!stateNav) return;
  stateNav.replaceChildren();
  const group = stateGroups[screen] ?? [];
  for (const [id, label] of group) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'state-link';
    button.dataset.stateTarget = id;
    button.textContent = label;
    const active = id === state;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
    stateNav.append(button);
  }
}

function fixtureForOpening(state) {
  return openingFixtures[state] ?? openingFixtures['opening-default'];
}

function applyOpening(state) {
  const fixture = fixtureForOpening(state);
  document.querySelector('#openingLocation').textContent = fixture.location;
  document.querySelector('#openingTitle').textContent = fixture.title;
  document.querySelector('#openingCopy').textContent = fixture.copy;
  document.querySelector('#openingIdentity').textContent = fixture.identity;
  document.querySelector('#openingGoal').textContent = fixture.goal;
  const asset = document.querySelector('#openingAsset');
  const assetMessage = document.querySelector('#openingAssetMessage');
  const missing = state === 'opening-missing';
  asset?.classList.toggle('is-missing', missing);
  if (assetMessage) {
    assetMessage.textContent = missing
      ? '序言插图暂未载入\n身份、目标与进入动作仍然可用'
      : '序言建立图\nart.chapter.newye.establishing';
  }
}

function renderDialogueHistory(items) {
  if (!dialogueHistory) return;
  dialogueHistory.replaceChildren();
  for (const [speaker, utterance] of items) {
    const line = document.createElement('p');
    line.className = 'dialogue-line';
    const name = document.createElement('strong');
    name.className = 'speaker';
    name.textContent = speaker;
    const copy = document.createElement('span');
    copy.className = 'utterance';
    copy.textContent = utterance;
    line.append(name, copy);
    dialogueHistory.append(line);
  }
  dialogueHistory.scrollTop = 0;
}

function makeRecoveryButton(label, target, primary = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  if (target.startsWith('dialogue-')) button.dataset.stateTarget = target;
  else button.dataset.action = target;
  button.classList.toggle('primary', primary);
  return button;
}

function renderDialogueRecovery(kind) {
  if (!dialogueRecovery) return;
  dialogueRecovery.replaceChildren();
  dialogueRecovery.hidden = !kind;
  if (kind === 'timeout') {
    dialogueRecovery.append(
      makeRecoveryButton('重新等待回应', 'dialogue-retrying', true),
      makeRecoveryButton('采用固定降级回应', 'use-offline'),
      makeRecoveryButton('返回继续编辑', 'dialogue-input'),
    );
  }
  if (kind === 'offline') {
    dialogueRecovery.append(
      makeRecoveryButton('使用固定离线回应', 'use-offline', true),
      makeRecoveryButton('稍后重新尝试', 'dialogue-retrying'),
      makeRecoveryButton('返回继续编辑', 'dialogue-input'),
    );
  }
}

function updateDialogueCount() {
  if (!dialogueInput || !dialogueCount || !dialogueHint || !sendDialogueButton) return;
  const count = [...dialogueInput.value].length;
  const overLimit = count > 280;
  dialogueCount.textContent = `${count} / 280`;
  dialogueInput.closest('.free-input')?.setAttribute('data-over-limit', String(overLimit));
  dialogueHint.dataset.error = String(overLimit);
  dialogueHint.textContent = overLimit
    ? `已超过上限 ${count - 280} 个字符；请删减，当前文字不会被清空。`
    : '自由输入只是表达，影响由本地规则确认。';
  sendDialogueButton.disabled = Boolean(currentDialogueSpec.disabled) || overLimit;
}

function applyDialogue(state) {
  currentDialogueSpec = dialogueFixtures[state] ?? dialogueFixtures['dialogue-input'];
  composing = Boolean(currentDialogueSpec.composing);
  renderDialogueHistory(currentDialogueSpec.history ?? baseDialogueHistory);
  if (dialogueStatus) {
    dialogueStatus.textContent = currentDialogueSpec.status;
    dialogueStatus.dataset.tone = currentDialogueSpec.tone;
    dialogueStatus.hidden = !currentDialogueSpec.status;
  }
  if (dialogueInput) {
    const preservesPending = [
      'dialogue-submitting',
      'dialogue-waiting',
      'dialogue-retrying',
    ].includes(state);
    dialogueInput.value =
      preservesPending && pendingDialogueDraft ? pendingDialogueDraft : currentDialogueSpec.draft;
    dialogueInput.disabled = Boolean(currentDialogueSpec.disabled);
    dialogueInput.dataset.composing = String(composing);
  }
  for (const button of document.querySelectorAll('[data-intent]')) {
    button.disabled =
      Boolean(currentDialogueSpec.disabled) || Boolean(currentDialogueSpec.recovery);
    button.setAttribute('aria-pressed', String(button.dataset.intent === selectedIntent));
  }
  if (sendDialogueButton)
    sendDialogueButton.textContent = currentDialogueSpec.primary ?? '送出话语';
  if (cancelDialogueButton) cancelDialogueButton.hidden = !currentDialogueSpec.showCancel;
  if (book) book.dataset.dialogueMode = currentDialogueSpec.recovery ? 'recovery' : 'standard';
  renderDialogueRecovery(currentDialogueSpec.recovery);
  updateDialogueCount();
}

function createTextList(container, items, tagName) {
  container.replaceChildren();
  for (const item of items) {
    const element = document.createElement(tagName);
    element.textContent = item;
    container.append(element);
  }
}

function applyResult(state) {
  const fixture = resultFixtures[state] ?? resultFixtures['result-narrow'];
  document.querySelector('#resultTitle').textContent = fixture.title;
  document.querySelector('#resultSummary').textContent = fixture.summary;
  document.querySelector('#resultArtLabel').textContent = fixture.art;
  document.querySelector('#resultReward').textContent = fixture.reward;
  document.querySelector('#resultSecondary').textContent = fixture.secondary;
  document.querySelector('#resultPrimary').textContent = fixture.primary;
  createTextList(document.querySelector('#resultCauses'), fixture.causes, 'li');
  createTextList(document.querySelector('#resultEvaluations'), fixture.evaluations, 'blockquote');
  if (book) book.dataset.resultTone = fixture.defeat ? 'defeat' : 'success';
  const scroller = document.querySelector('.result-detail-scroll');
  if (scroller) scroller.scrollTop = 0;
}

function validState(screen, requested) {
  const options = stateGroups[screen] ?? [];
  return options.some(([id]) => id === requested) ? requested : defaultStateByScreen[screen];
}

function setRepresentativeState(requested, focusStateButton = false) {
  window.clearTimeout(stateTimer);
  closeAllOverlays(false);
  activeState = validState(activeScreen, requested) ?? '';
  if (book) book.dataset.representativeState = activeState;
  if (activeScreen === 'chapter-opening') applyOpening(activeState);
  if (activeScreen === 'dialogue') applyDialogue(activeState);
  if (activeScreen === 'result')
    applyResult(activeState === 'result-leave' ? 'result-narrow' : activeState);
  renderStateNav(activeScreen, activeState);
  setUrlParam('state', activeState);
  if (activeState === 'opening-goal')
    stateTimer = window.setTimeout(() => openDrawer('本章目标', 'goal', chapterGoalButton), 0);
  if (activeState === 'result-leave')
    stateTimer = window.setTimeout(() => openLeaveConfirm(backButton), 0);
  if (focusStateButton && !['opening-goal', 'result-leave'].includes(activeState)) {
    window.requestAnimationFrame(() =>
      stateNav?.querySelector(`[data-state-target="${activeState}"]`)?.focus(),
    );
  }
}

function activateScreen(id, requestedState) {
  if (!screenIds.has(id)) return;
  activeScreen = id;
  if (book) book.dataset.activeScreen = id;
  for (const screen of screens) screen.classList.toggle('is-active', screen.dataset.screen === id);
  for (const link of links) link.classList.toggle('is-active', link.dataset.target === id);
  const active = screens.find((screen) => screen.dataset.screen === id);
  if (sceneTitle && active?.dataset.title) sceneTitle.textContent = active.dataset.title;
  setUrlParam('screen', id);
  setRepresentativeState(requestedState ?? defaultStateByScreen[id]);
}

function focusableElements(overlay) {
  return [
    ...overlay.querySelectorAll('button:not([disabled]), textarea:not([disabled]), [tabindex="0"]'),
  ].filter((element) => !element.hidden);
}

function trapModalFocus(event) {
  const overlay = visibleOverlay();
  if (!overlay || overlay === drawer || event.key !== 'Tab') return;
  const focusable = focusableElements(overlay);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function handleAction(action, trigger) {
  if (action === 'open-progress') openDrawer('当前职责', 'progress', trigger);
  if (action === 'open-codex') openDrawer('人物志', 'codex', trigger);
  if (action === 'open-chapter-goal') openDrawer('本章目标', 'goal', trigger);
  if (action === 'open-system') openSystem(trigger);
  if (action === 'close-overlay') closeOverlay(visibleOverlay());
  if (action === 'leave-chapter') openLeaveConfirm(backButton);
  if (action === 'confirm-leave') {
    closeOverlay(leaveConfirm, false);
    showStatus('原型行为：返回章节目录，并保留最近一次有效存档。');
  }
  if (action === 'back') {
    if (activeScreen === 'result') openLeaveConfirm(trigger);
    else showStatus('原型行为：返回章节目录，并恢复目录焦点。');
  }
}

function handleDialogueAction(action) {
  const savedDraft = dialogueInput?.value ?? '';
  if (action === 'send-dialogue') {
    if (composing) return showStatus('输入法仍在组合文字，本次没有提交。');
    if ([...(dialogueInput?.value ?? '')].length > 280)
      return showStatus('请先将内容删减到 280 字以内。');
    pendingDialogueDraft = savedDraft;
    setRepresentativeState('dialogue-submitting');
    stateTimer = window.setTimeout(() => setRepresentativeState('dialogue-waiting'), 650);
  }
  if (action === 'cancel-wait') {
    pendingDialogueDraft = savedDraft;
    setRepresentativeState('dialogue-input');
    if (dialogueInput) dialogueInput.value = savedDraft;
    updateDialogueCount();
    showStatus('已经取消等待；旧响应不会覆盖当前对话。');
  }
  if (action === 'use-offline') {
    setRepresentativeState('dialogue-input');
    showStatus('已采用固定离线回应；没有修改人物状态或重复结算。');
  }
}

for (const link of links) link.addEventListener('click', () => activateScreen(link.dataset.target));
for (const link of directionLinks)
  link.addEventListener('click', () => setDirection(link.dataset.direction));

document.addEventListener('click', (event) => {
  const stateTarget = event.target.closest('[data-state-target]')?.dataset.stateTarget;
  if (stateTarget) return setRepresentativeState(stateTarget, true);
  const intent = event.target.closest('[data-intent]')?.dataset.intent;
  if (intent) {
    const draft = dialogueInput?.value ?? '';
    selectedIntent = intent === selectedIntent ? '' : intent;
    applyDialogue(activeState);
    if (dialogueInput) dialogueInput.value = draft;
    updateDialogueCount();
    return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  handleAction(action, event.target.closest('[data-action]'));
  handleDialogueAction(action);
});

document.addEventListener('keydown', (event) => {
  trapModalFocus(event);
  if (event.key === 'Escape') {
    event.preventDefault();
    const overlay = visibleOverlay();
    if (overlay) closeOverlay(overlay);
    else openSystem(document.activeElement);
  }
  if (event.key === 'Enter' && event.ctrlKey && document.activeElement === dialogueInput) {
    event.preventDefault();
    handleDialogueAction('send-dialogue');
  }
});

dialogueInput?.addEventListener('input', updateDialogueCount);
dialogueInput?.addEventListener('compositionstart', () => {
  composing = true;
  dialogueInput.dataset.composing = 'true';
});
dialogueInput?.addEventListener('compositionend', () => {
  composing = false;
  dialogueInput.dataset.composing = 'false';
  updateDialogueCount();
});

annotationToggle?.addEventListener('click', () =>
  setAnnotations(shell?.dataset.annotations !== 'true'),
);
focusToggle?.addEventListener('click', () => setFocusMode(shell?.dataset.focus !== 'true'));
window.addEventListener('resize', updateViewport);

const params = new URLSearchParams(window.location.search);
activateScreen(params.get('screen') ?? 'chapter-opening', params.get('state'));
setFocusMode(params.get('focus') === '1');
setAnnotations(params.get('annotations') !== '0');
setDirection(params.get('direction') ?? 'a');
updateViewport();
/* global document, HTMLElement, URL, URLSearchParams, window */
