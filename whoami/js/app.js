(function (global) {
  const B = global.Blindspot;
  const I18N = B.I18N;
  const t = (...args) => I18N.t(...args);

  const SESSION_KEY = 'blindspot_room_session';
  const NICKNAME_KEY = 'blindspot_nickname';
  const COL_WIDTH_KEY = 'blindspot_col_width';
  const DEFAULT_COL_WIDTH = 270;
  const MIN_COL_WIDTH = 190;
  const MAX_COL_WIDTH = 440;

  function shouldUseP2P() {
    const params = new URLSearchParams(global.location.search || '');
    const explicit = params.get('transport');
    if (explicit === 'p2p') return true;
    if (explicit === 'server') return false;
    const host = (global.location.hostname || '').toLowerCase();
    return global.location.protocol === 'file:' || host.endsWith('.github.io');
  }
  const USE_P2P = shouldUseP2P();

  // ---------- App Mode & Session State ----------
  let appMode = 'menu'; // 'menu' | 'online' | 'local'
  let session = null;   // { roomCode, playerId, token }
  let eventSource = null;
  let state = null;
  let drafts = {};      // { [playerId]: { mode: 'ask' | 'guess', text: '', followupText: '' } }
  let topbarCollapsed = false;
  let endModalDismissed = false;
  let toastTimer = null;

  let menuCreateConfig = {
    packId: 'mixed',
    winTarget: 2,
  };

  function makeDefaultSetupPlayers() {
    const names = t('defaultPlayers');
    return names.map((name, i) => ({ name, isBot: i > 0 }));
  }

  let setupDraft = {
    players: makeDefaultSetupPlayers(),
    packId: 'mixed',
    winTarget: 2,
    customizedNames: false,
  };

  // ---------- DOM References ----------
  const els = {
    appShell: document.getElementById('app'),
    topbar: document.getElementById('topbar'),
    showTopbarBtn: document.getElementById('showTopbarBtn'),
    showTopbarLabel: document.getElementById('showTopbarLabel'),
    hideTopbarBtn: document.getElementById('hideTopbarBtn'),
    hideTopbarLabel: document.getElementById('hideTopbarLabel'),
    brandBtn: document.getElementById('brandBtn'),
    brandTitle: document.getElementById('brandTitle'),
    headerRoomPill: document.getElementById('headerRoomPill'),
    observerPill: document.getElementById('observerPill'),
    goalTracker: document.getElementById('goalTracker'),
    goalCount: document.getElementById('goalCount'),
    langToggle: document.getElementById('langToggle'),
    povSwitcherWrap: document.getElementById('povSwitcherWrap'),
    povLabel: document.getElementById('povLabel'),
    povSelect: document.getElementById('povSelect'),
    colWidthControl: document.getElementById('colWidthControl'),
    colWidthLabel: document.getElementById('colWidthLabel'),
    colWidthRange: document.getElementById('colWidthRange'),
    colWidthVal: document.getElementById('colWidthVal'),
    openSetupBtn: document.getElementById('openSetupBtn'),
    leaveRoomHeaderBtn: document.getElementById('leaveRoomHeaderBtn'),
    toastBar: document.getElementById('toastBar'),
    // Views
    menuView: document.getElementById('menuView'),
    lobbyView: document.getElementById('lobbyView'),
    prepareView: document.getElementById('prepareView'),
    gameView: document.getElementById('gameView'),
    actionDock: document.getElementById('actionDock'),
    // Prepare elements
    prepareKicker: document.getElementById('prepareKicker'),
    prepareTitle: document.getElementById('prepareTitle'),
    prepareSub: document.getElementById('prepareSub'),
    prepareGrid: document.getElementById('prepareGrid'),
    prepareFooter: document.getElementById('prepareFooter'),
    // Menu elements
    rulesKicker: document.getElementById('rulesKicker'),
    rulesHeading: document.getElementById('rulesHeading'),
    rulesIntro: document.getElementById('rulesIntro'),
    rulesSubheading: document.getElementById('rulesSubheading'),
    rulesList: document.getElementById('rulesList'),
    menuHeroTitle: document.getElementById('menuHeroTitle'),
    nicknameLabel: document.getElementById('nicknameLabel'),
    nicknameInput: document.getElementById('nicknameInput'),
    menuError: document.getElementById('menuError'),
    createCardTitle: document.getElementById('createCardTitle'),
    createCardDesc: document.getElementById('createCardDesc'),
    createPackLabel: document.getElementById('createPackLabel'),
    createPackSelect: document.getElementById('createPackSelect'),
    createWinLabel: document.getElementById('createWinLabel'),
    createWinDec: document.getElementById('createWinDec'),
    createWinVal: document.getElementById('createWinVal'),
    createWinUnit: document.getElementById('createWinUnit'),
    createWinInc: document.getElementById('createWinInc'),
    createRoomBtn: document.getElementById('createRoomBtn'),
    joinCardTitle: document.getElementById('joinCardTitle'),
    joinCardDesc: document.getElementById('joinCardDesc'),
    joinRoomForm: document.getElementById('joinRoomForm'),
    roomCodeLabel: document.getElementById('roomCodeLabel'),
    joinCodeInput: document.getElementById('joinCodeInput'),
    joinRoomBtn: document.getElementById('joinRoomBtn'),
    tryDemoPrompt: document.getElementById('tryDemoPrompt'),
    enterDemoBtn: document.getElementById('enterDemoBtn'),
    // Lobby elements
    lobbyCodeCaption: document.getElementById('lobbyCodeCaption'),
    lobbyCodeDigits: document.getElementById('lobbyCodeDigits'),
    lobbySub: document.getElementById('lobbySub'),
    copyCodeBtn: document.getElementById('copyCodeBtn'),
    copyLinkBtn: document.getElementById('copyLinkBtn'),
    lobbyPlayersTitle: document.getElementById('lobbyPlayersTitle'),
    lobbyAddBotBtn: document.getElementById('lobbyAddBotBtn'),
    lobbyRoster: document.getElementById('lobbyRoster'),
    lobbySettingsTitle: document.getElementById('lobbySettingsTitle'),
    lobbyPackLabel: document.getElementById('lobbyPackLabel'),
    lobbyPackSelect: document.getElementById('lobbyPackSelect'),
    lobbyPackDesc: document.getElementById('lobbyPackDesc'),
    lobbyWinLabel: document.getElementById('lobbyWinLabel'),
    lobbyWinDec: document.getElementById('lobbyWinDec'),
    lobbyWinVal: document.getElementById('lobbyWinVal'),
    lobbyWinUnit: document.getElementById('lobbyWinUnit'),
    lobbyWinInc: document.getElementById('lobbyWinInc'),
    lobbyWinHint: document.getElementById('lobbyWinHint'),
    lobbyLeaveBtn: document.getElementById('lobbyLeaveBtn'),
    lobbyWaitNote: document.getElementById('lobbyWaitNote'),
    lobbyStartBtn: document.getElementById('lobbyStartBtn'),
    // Game Grid
    deductionGrid: document.getElementById('deductionGrid'),
    gridHead: document.getElementById('gridHead'),
    gridBody: document.getElementById('gridBody'),
    matrixViewport: document.getElementById('matrixViewport'),
    // Local Demo Setup Modal
    setupModal: document.getElementById('setupModal'),
    setupTitle: document.getElementById('setupTitle'),
    setupSubtitle: document.getElementById('setupSubtitle'),
    playersFieldLabel: document.getElementById('playersFieldLabel'),
    playersHint: document.getElementById('playersHint'),
    wordPackFieldLabel: document.getElementById('wordPackFieldLabel'),
    endCondFieldLabel: document.getElementById('endCondFieldLabel'),
    endCondHint: document.getElementById('endCondHint'),
    closeSetupBtn: document.getElementById('closeSetupBtn'),
    cancelSetupBtn: document.getElementById('cancelSetupBtn'),
    addPlayerBtn: document.getElementById('addPlayerBtn'),
    playerSetupList: document.getElementById('playerSetupList'),
    packSelect: document.getElementById('packSelect'),
    packDesc: document.getElementById('packDesc'),
    winTargetDec: document.getElementById('winTargetDec'),
    winTargetInc: document.getElementById('winTargetInc'),
    winTargetVal: document.getElementById('winTargetVal'),
    winTargetUnit: document.getElementById('winTargetUnit'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    startGameBtn: document.getElementById('startGameBtn'),
    // Rules Modal
    rulesModal: document.getElementById('rulesModal'),
    rulesModalTitle: document.getElementById('rulesModalTitle'),
    rulesModalIntro: document.getElementById('rulesModalIntro'),
    rulesModalSubheading: document.getElementById('rulesModalSubheading'),
    rulesModalList: document.getElementById('rulesModalList'),
    closeRulesModalBtn: document.getElementById('closeRulesModalBtn'),
    // End Modal
    endModal: document.getElementById('endModal'),
    endTitle: document.getElementById('endTitle'),
    endSubtitle: document.getElementById('endSubtitle'),
    podiumList: document.getElementById('podiumList'),
    inspectBoardBtn: document.getElementById('inspectBoardBtn'),
    playAgainBtn: document.getElementById('playAgainBtn'),
  };

  // ---------- Helpers ----------
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hasCJK(str) {
    return /[\u4e00-\u9fff]/.test(str || '');
  }

  function getInitials(name) {
    const clean = (name || '?').trim();
    if (!clean) return '?';
    if (hasCJK(clean)) {
      return clean.length <= 2 ? clean : clean.slice(-2);
    }
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  function getTinyDotLabel(name) {
    const clean = (name || '?').trim();
    if (!clean) return '?';
    if (hasCJK(clean)) return clean.slice(-1);
    return clean[0].toUpperCase();
  }

  function formatRoomCode(code) {
    const digits = String(code || '').replace(/\D/g, '').slice(0, 8);
    return digits.length > 4 ? digits.slice(0, 4) + ' ' + digits.slice(4) : digits;
  }

  function parseRoomCode(raw) {
    return String(raw || '').replace(/\D/g, '');
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (_) {}
    document.body.removeChild(ta);
  }

  function getDraft(playerId) {
    if (!drafts[playerId]) {
      drafts[playerId] = { mode: 'ask', text: '', followupText: '' };
    }
    return drafts[playerId];
  }

  function getQuestionHintHtml(text) {
    const v = B.detectQuestionViolation ? B.detectQuestionViolation(text) : null;
    if (v === 'or') {
      return `<span class="dock-hint" style="color:var(--violation-ink);font-weight:700;">⚠️ ${escapeHtml(t('noOrWarning'))}</span>`;
    }
    if (v === 'meta') {
      return `<span class="dock-hint" style="color:var(--violation-ink);font-weight:700;">⚠️ ${escapeHtml(t('metaInfoWarning'))}</span>`;
    }
    if (v === 'non_binary') {
      return `<span class="dock-hint" style="color:var(--unsure-ink);font-weight:600;">⚠️ ${escapeHtml(t('nonBinaryWarning'))}</span>`;
    }
    return null;
  }

  function showToast(msg, duration = 3600) {
    els.toastBar.textContent = msg;
    els.toastBar.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toastBar.classList.remove('visible');
    }, duration);
  }

  function setMenuError(msg) {
    if (!msg) {
      els.menuError.textContent = '';
      els.menuError.classList.add('hidden');
    } else {
      els.menuError.textContent = msg;
      els.menuError.classList.remove('hidden');
    }
  }

  function scrollToBottomOfGrid() {
    requestAnimationFrame(() => {
      els.matrixViewport.scrollTo({
        top: els.matrixViewport.scrollHeight,
        behavior: 'smooth',
      });
    });
  }

  function saveSession(sess) {
    session = sess;
    try {
      if (sess) global.sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
      else global.sessionStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function loadSession() {
    try {
      const raw = global.sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveNickname(name) {
    try {
      if (name) global.localStorage.setItem(NICKNAME_KEY, name);
    } catch (_) {}
  }

  function loadNickname() {
    try {
      return global.localStorage.getItem(NICKNAME_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  let currentColWidth = DEFAULT_COL_WIDTH;

  function loadColWidth() {
    try {
      const raw = Number(global.localStorage.getItem(COL_WIDTH_KEY));
      if (raw >= MIN_COL_WIDTH && raw <= MAX_COL_WIDTH) return Math.round(raw);
    } catch (_) {}
    return DEFAULT_COL_WIDTH;
  }

  function applyColWidth(widthPx, persist = true) {
    const clamped = Math.max(MIN_COL_WIDTH, Math.min(MAX_COL_WIDTH, Math.round(widthPx)));
    currentColWidth = clamped;
    document.documentElement.style.setProperty('--col-width', clamped + 'px');
    if (els.colWidthRange) els.colWidthRange.value = String(clamped);
    if (els.colWidthVal) els.colWidthVal.textContent = clamped + 'px';
    if (persist) {
      try {
        global.localStorage.setItem(COL_WIDTH_KEY, String(clamped));
      } catch (_) {}
    }
  }

  // ---------- Server API & P2P Transport ----------
  async function apiPost(url, payload) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'request_failed');
      err.code = data.error || 'request_failed';
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function disconnectSSE() {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  }

  function connectSSE(roomCode, playerId, token) {
    disconnectSSE();
    const url = `/api/rooms/${encodeURIComponent(roomCode)}/events?playerId=${encodeURIComponent(
      playerId
    )}&token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);
    es.addEventListener('state', (evt) => {
      try {
        applyIncomingOnlineState(JSON.parse(evt.data));
      } catch (_) {}
    });
    eventSource = es;
  }

  function applyIncomingOnlineState(nextState) {
    const prev = state;
    const prevStatus = prev ? prev.status : null;
    const prevTurn = prev && prev.turns && prev.turns.length ? prev.turns[prev.currentTurnIndex] : null;
    const nextTurn =
      nextState.turns && nextState.turns.length
        ? nextState.turns[nextState.currentTurnIndex]
        : null;

    state = nextState;
    appMode = 'online';
    if (session && typeof nextState.epoch === 'number' && nextState.epoch !== session.epoch) {
      saveSession(Object.assign({}, session, { epoch: nextState.epoch }));
    }

    const sep = I18N.getLang() === 'zh' ? '、' : ' & ';
    if (prev && prev.isObserver && !nextState.isObserver) {
      drafts = {};
      endModalDismissed = false;
      showToast(t('toastObserverPromoted'), 4500);
    } else if (prevStatus === 'lobby' && nextState.status === 'preparing') {
      drafts = {};
      endModalDismissed = false;
      showToast(t('toastPrepareStarted'), 4000);
    } else if (prevStatus === 'preparing' && nextState.status === 'preparing') {
      if (nextState.prepareRound > (prev ? prev.prepareRound || 1 : 1)) {
        const ids = (nextState.lastEvent && nextState.lastEvent.replacedIds) || [];
        const names = ids
          .map((id) => B.getPlayerName(B.getPlayer(state, id)))
          .join(sep);
        if (names) showToast(t('toastWordsReplaced', names), 4500);
      }
    } else if ((prevStatus === 'lobby' || prevStatus === 'preparing') && nextState.status === 'playing') {
      drafts = {};
      endModalDismissed = false;
      showToast(t('toastGameStarted'));
    } else if (prevStatus === 'playing' && nextState.status === 'finished') {
      endModalDismissed = false;
      showToast(t('toastGameFinished'));
    } else if (prevTurn && nextTurn) {
      if (prevTurn.number === nextTurn.number && prevTurn.phase !== nextTurn.phase) {
        if (nextTurn.phase === 'phase2') {
          showToast(t('toastP2Started'));
          scrollToBottomOfGrid();
        } else if (nextTurn.phase === 'phase3_ask') {
          const names = B.getPhase3EligiblePlayers(state, nextTurn)
            .map((p) => B.getPlayerName(p))
            .join(sep);
          showToast(t('toastP3AskStarted', names), 4500);
          scrollToBottomOfGrid();
        } else if (nextTurn.phase === 'phase3_answer') {
          showToast(t('toastP3AnsStarted'), 4000);
          scrollToBottomOfGrid();
        }
      } else if (nextTurn.number > prevTurn.number) {
        const ids = (nextState.lastEvent && nextState.lastEvent.newlySolvedIds) || [];
        if (ids.length > 0) {
          const names = ids.map((id) => B.getPlayerName(B.getPlayer(state, id))).join(sep);
          showToast(t('toastTurnSolved', names, nextTurn.number));
        } else {
          showToast(t('toastTurnDone', prevTurn.number, nextTurn.number));
        }
        scrollToBottomOfGrid();
      }
    }

    renderAll();
  }

  function mapServerError(code) {
    if (code === 'name_required') return t('errNameRequired');
    if (code === 'room_not_found') return t('errRoomNotFound');
    if (code === 'game_already_started') return t('errGameStarted');
    if (code === 'room_full') return t('errRoomFull');
    if (code === 'p2p_unavailable') return t('errP2pUnavailable');
    if (code === 'p2p_failed' || code === 'p2p_timeout') return t('errP2pFailed');
    return t('errNetwork');
  }

  function handleHostDisconnected() {
    if (appMode !== 'online') return;
    state = null;
    drafts = {};
    endModalDismissed = false;
    saveSession(null);
    appMode = 'menu';
    topbarCollapsed = false;
    els.endModal.classList.add('hidden');
    renderAll();
    showToast(t('toastHostDisconnected'), 4500);
  }

  function handleFailoverEvent(info) {
    if (!info) return;
    if (info.stage === 'promoting') {
      showToast(t('toastFailoverPromoting'), 6000);
    } else if (info.stage === 'promoted') {
      if (session && typeof info.epoch === 'number') {
        saveSession(Object.assign({}, session, { epoch: info.epoch }));
      }
      showToast(t('toastFailoverPromoted'), 4500);
    } else if (info.stage === 'reconnecting') {
      showToast(t('toastFailoverReconnecting', info.candidateName || ''), 6000);
    } else if (info.stage === 'reconnected') {
      if (session && typeof info.epoch === 'number') {
        saveSession(Object.assign({}, session, { epoch: info.epoch }));
      }
      showToast(t('toastFailoverReconnected', info.newHostName || ''), 4500);
    }
  }

  if (USE_P2P && B.P2P) {
    B.P2P.setCallbacks({
      onState: (nextState) => applyIncomingOnlineState(nextState),
      onDisconnect: () => handleHostDisconnected(),
      onFailover: (info) => handleFailoverEvent(info),
    });
  }

  async function sendOnlineAction(action, payload) {
    if (!session) return null;
    if (USE_P2P && B.P2P) {
      return await B.P2P.sendAction(action, payload || {});
    }
    return await apiPost(
      `/api/rooms/${session.roomCode}/${action}`,
      Object.assign({ playerId: session.playerId, token: session.token }, payload || {})
    );
  }

  async function leaveCurrentMode() {
    if (appMode === 'online' && session) {
      if (USE_P2P && B.P2P) {
        await B.P2P.leaveRoom();
        saveSession(null);
      } else {
        const { roomCode, playerId, token } = session;
        disconnectSSE();
        saveSession(null);
        try {
          await apiPost(`/api/rooms/${roomCode}/leave`, { playerId, token });
        } catch (_) {}
      }
    }
    state = null;
    drafts = {};
    endModalDismissed = false;
    appMode = 'menu';
    topbarCollapsed = false;
    els.endModal.classList.add('hidden');
    try {
      const url = new URL(window.location.href);
      let changed = false;
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        changed = true;
      }
      if (url.searchParams.has('e')) {
        url.searchParams.delete('e');
        changed = true;
      }
      if (changed) window.history.replaceState({}, '', url.toString());
    } catch (_) {}
    renderAll();
  }

  // ---------- Rendering: Topbar & Views ----------
  function renderTopbarAndViews() {
    const lang = I18N.getLang();
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('pageTitle');

    els.brandTitle.textContent = t('brandTitle');
    els.povLabel.textContent = t('seatPov');
    els.colWidthLabel.textContent = t('colWidthLabel');
    els.colWidthControl.title = t('colWidthResetTitle');
    els.openSetupBtn.textContent = t('newGameBtn');
    els.leaveRoomHeaderBtn.textContent = t('leaveRoomBtn');
    els.hideTopbarLabel.textContent = t('hideTopbarLabel');
    els.showTopbarLabel.textContent = t('showTopbarLabel');

    for (const btn of els.langToggle.querySelectorAll('.lang-btn')) {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    }

    const inMenu = appMode === 'menu';
    const inLobby = appMode === 'online' && state && state.status === 'lobby';
    const inPrepare = Boolean(state && state.status === 'preparing');
    const inGame =
      Boolean(state && (state.status === 'playing' || state.status === 'finished'));

    if (!inGame) topbarCollapsed = false;

    els.topbar.classList.toggle('hidden', inGame && topbarCollapsed);
    els.showTopbarBtn.classList.toggle('hidden', !(inGame && topbarCollapsed));
    els.appShell.classList.toggle('topbar-collapsed', inGame && topbarCollapsed);

    els.menuView.classList.toggle('hidden', !inMenu);
    els.lobbyView.classList.toggle('hidden', !inLobby);
    els.prepareView.classList.toggle('hidden', !inPrepare);
    els.gameView.classList.toggle('hidden', !inGame);
    els.actionDock.classList.toggle('hidden', !inGame);

    const showRoomPill = appMode === 'online' && state && state.roomCode;
    els.headerRoomPill.classList.toggle('hidden', !showRoomPill);
    if (showRoomPill) {
      els.headerRoomPill.textContent = `${t('roomPillPrefix')} ${formatRoomCode(state.roomCode)}`;
    }

    const obsList = (state && state.observers) || [];
    const isObs = Boolean(state && state.isObserver);
    const showObsPill = appMode === 'online' && Boolean(state) && (isObs || obsList.length > 0);
    els.observerPill.classList.toggle('hidden', !showObsPill);
    if (showObsPill) {
      const obsNames = obsList.map((o) => B.I18N.pickText(o.name)).join(lang === 'zh' ? '、' : ', ');
      els.observerPill.classList.toggle('is-self', isObs);
      els.observerPill.textContent = isObs
        ? obsList.length > 1
          ? `${t('observerBadge')} (${obsList.length})`
          : t('observerBadge')
        : t('observerCountBadge', obsList.length);
      els.observerPill.title = obsNames ? t('observerListTooltip', obsNames) : '';
    }

    els.langToggle.classList.toggle('hidden', !inMenu);
    els.goalTracker.classList.toggle('hidden', !inGame);
    els.povSwitcherWrap.classList.toggle('hidden', !(appMode === 'local' && (inGame || inPrepare)));
    els.colWidthControl.classList.toggle('hidden', !inGame);
    els.openSetupBtn.classList.toggle('hidden', !(appMode === 'local' && (inGame || inPrepare)));
    els.leaveRoomHeaderBtn.classList.toggle('hidden', inMenu);
    els.hideTopbarBtn.classList.toggle('hidden', !inGame);

    if (appMode === 'local' && (inGame || inPrepare)) {
      els.povSelect.innerHTML = state.players
        .map((p) => {
          const name = B.getPlayerName(p);
          const suffix = p.isBot ? t('botOptionSuffix') : '';
          const selected = p.id === state.viewerId ? 'selected' : '';
          return `<option value="${escapeHtml(p.id)}" ${selected}>${escapeHtml(name)}${escapeHtml(suffix)}</option>`;
        })
        .join('');
    }

    if (!inGame) return;

    els.goalCount.textContent = t('goalCount', state.solvedCount, state.winTarget);
  }

  function renderRulesPhasesHtml() {
    const phases = t('rulesPhases') || [];
    return phases
      .map(
        (ph) => `
          <div class="rule-phase-card">
            <div class="rule-phase-head">
              <span class="rule-phase-tag">${escapeHtml(ph.phase)}</span>
              <span class="rule-phase-title">${escapeHtml(ph.title)}</span>
            </div>
            <ul class="rule-bullets">
              ${ph.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
            </ul>
          </div>
        `
      )
      .join('');
  }

  function renderRulesModal() {
    els.rulesModalTitle.textContent = t('rulesHeading');
    els.rulesModalIntro.textContent = t('rulesIntro');
    els.rulesModalSubheading.textContent = t('rulesSubheading');
    els.rulesModalList.innerHTML = renderRulesPhasesHtml();
  }

  function toggleRulesModal(forceState) {
    const willOpen =
      typeof forceState === 'boolean'
        ? forceState
        : els.rulesModal.classList.contains('hidden');
    if (willOpen) {
      renderRulesModal();
      els.rulesModal.classList.remove('hidden');
    } else {
      els.rulesModal.classList.add('hidden');
    }
  }

  // ---------- Rendering: Create & Join Menu ----------
  function renderMenuView() {
    if (appMode !== 'menu') return;

    els.rulesKicker.textContent = t('rulesKicker');
    els.menuHeroTitle.textContent = t('menuHeroTitle');
    els.rulesHeading.textContent = t('rulesHeading');
    els.rulesIntro.textContent = t('rulesIntro');
    els.rulesSubheading.textContent = t('rulesSubheading');
    els.rulesList.innerHTML = renderRulesPhasesHtml();

    els.nicknameLabel.textContent = t('nicknameLabel');
    els.nicknameInput.placeholder = t('nicknamePlaceholder');

    els.createCardTitle.textContent = t('createCardTitle');
    els.createCardDesc.textContent = t('createCardDesc');
    els.createPackLabel.textContent = t('wordPackLabel');
    els.createWinLabel.textContent = t('endCondLabel');
    els.createRoomBtn.textContent = t('createRoomBtn');

    els.joinCardTitle.textContent = t('joinCardTitle');
    els.joinCardDesc.textContent = t('joinCardDesc');
    els.roomCodeLabel.textContent = t('roomCodeLabel');
    els.joinCodeInput.placeholder = t('roomCodePlaceholder');
    els.joinRoomBtn.textContent = t('joinRoomBtn');

    els.tryDemoPrompt.textContent = t('tryDemoPrompt');
    els.enterDemoBtn.textContent = t('tryDemoLink');

    const packs = Object.values(B.WORD_PACKS);
    els.createPackSelect.innerHTML = packs
      .map(
        (pk) =>
          `<option value="${escapeHtml(pk.id)}" ${pk.id === menuCreateConfig.packId ? 'selected' : ''}>${escapeHtml(
            I18N.pickText(pk.name)
          )}</option>`
      )
      .join('');

    els.createWinVal.textContent = String(menuCreateConfig.winTarget);
    els.createWinUnit.textContent = t('endCondUnit', menuCreateConfig.winTarget);
    els.createWinDec.disabled = menuCreateConfig.winTarget <= 1;
    els.createWinInc.disabled = menuCreateConfig.winTarget >= 8;
  }

  // ---------- Rendering: Waiting Lobby ----------
  function renderLobbyView() {
    if (appMode !== 'online' || !state || state.status !== 'lobby') return;

    const isHost = state.viewerId === state.hostId;
    els.lobbyCodeCaption.textContent = t('lobbyCodeCaption');
    els.lobbyCodeDigits.textContent = formatRoomCode(state.roomCode);
    els.lobbySub.textContent =
      USE_P2P && isHost ? `${t('lobbySub')} ${t('p2pHostKeepOpenHint')}` : t('lobbySub');
    els.copyCodeBtn.textContent = t('copyCodeBtn');
    els.copyLinkBtn.textContent = t('copyLinkBtn');

    els.lobbyPlayersTitle.textContent = t('lobbyPlayersTitle', state.players.length, 8);
    els.lobbyAddBotBtn.textContent = t('addBotBtn');
    els.lobbyAddBotBtn.classList.toggle('hidden', !isHost || state.players.length >= 8);

    els.lobbyRoster.innerHTML = state.players
      .map((p) => {
        const name = B.getPlayerName(p);
        const initials = getInitials(name);
        const avatarFontSize = hasCJK(initials) && initials.length > 1 ? '10.5px' : '12px';
        const isMe = p.id === state.viewerId;
        return `
          <div class="lobby-player-row">
            <div class="lobby-player-left">
              <span class="avatar" style="background:${p.color.avatar};font-size:${avatarFontSize}">${escapeHtml(initials)}</span>
              <span class="player-name">${escapeHtml(name)}</span>
              ${isMe ? `<span class="tag-you">${escapeHtml(t('youTag'))}</span>` : ''}
              ${p.isHost ? `<span class="tag-host">${escapeHtml(t('hostBadge'))}</span>` : ''}
              ${p.isBot ? `<span class="tag-bot">${escapeHtml(t('botTag'))}</span>` : ''}
            </div>
            ${
              isHost && p.isBot
                ? `<button type="button" class="icon-btn" data-remove-bot="${escapeHtml(p.id)}" aria-label="Remove bot">✕</button>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    els.lobbySettingsTitle.textContent = t('lobbyTitle');
    els.lobbyPackLabel.textContent = t('wordPackLabel');
    els.lobbyWinLabel.textContent = t('endCondLabel');
    els.lobbyWinHint.textContent = t('endCondHint');

    const packs = Object.values(B.WORD_PACKS);
    els.lobbyPackSelect.innerHTML = packs
      .map(
        (pk) =>
          `<option value="${escapeHtml(pk.id)}" ${pk.id === state.packId ? 'selected' : ''}>${escapeHtml(
            I18N.pickText(pk.name)
          )}</option>`
      )
      .join('');
    els.lobbyPackSelect.disabled = !isHost;
    const currentPack = B.WORD_PACKS[state.packId] || B.WORD_PACKS.mixed;
    els.lobbyPackDesc.textContent = I18N.pickText(currentPack.description);

    const maxTarget = Math.max(1, state.players.length);
    const displayTarget = Math.min(state.winTarget, maxTarget);
    els.lobbyWinVal.textContent = String(displayTarget);
    els.lobbyWinUnit.textContent = t('endCondUnit', displayTarget);
    els.lobbyWinDec.disabled = !isHost || displayTarget <= 1;
    els.lobbyWinInc.disabled = !isHost || displayTarget >= maxTarget;

    els.lobbyLeaveBtn.textContent = t('leaveLobbyBtn');
    els.lobbyStartBtn.textContent = t('startRoomGameBtn');

    if (isHost) {
      els.lobbyStartBtn.classList.remove('hidden');
      const canStart = state.players.length >= 2;
      els.lobbyStartBtn.disabled = !canStart;
      els.lobbyWaitNote.textContent = canStart ? '' : t('needTwoPlayersHint');
    } else {
      els.lobbyStartBtn.classList.add('hidden');
      els.lobbyWaitNote.textContent = t('waitingForHost');
    }
  }

  // ---------- Rendering: Grid Headers ----------
  function renderGridHead() {
    if (!state || !state.turns || !state.turns.length) return;
    els.deductionGrid.style.setProperty('--player-count', String(state.players.length));
    const viewerId = state.viewerId;

    let html = '<tr>';
    html += `
      <th class="turn-col-head">
        <span class="turn-col-title">${escapeHtml(t('turnColTitle'))}</span>
      </th>
    `;

    for (const p of state.players) {
      const isViewer = p.id === viewerId;
      const isObserver = Boolean(state.isObserver);
      const pName = B.getPlayerName(p);
      const pWord = B.getPlayerWord(p);
      const canSeeWord = Boolean(pWord) && (isObserver ? p.solved || state.status === 'finished' : !isViewer || p.solved || state.status === 'finished');

      let wordCardHtml = '';
      if (canSeeWord) {
        const revealedClass = isViewer ? 'revealed-word' : 'visible-word';
        wordCardHtml = `
          <div class="word-card ${revealedClass}">
            <div class="word-main">
              <span class="word-text" title="${escapeHtml(pWord)}">${escapeHtml(pWord)}</span>
            </div>
          </div>
        `;
      } else {
        wordCardHtml = `
          <div class="word-card hidden-word" title="${escapeHtml(isObserver ? t('observerHiddenTooltip') : t('hiddenTooltip'))}">
            <div class="word-main">
              <span class="word-hidden-dots">?</span>
            </div>
            <span class="word-hidden-caption">${escapeHtml(isObserver ? t('observerHiddenCaption') : t('hiddenCaption'))}</span>
          </div>
        `;
      }

      const colClasses = ['player-col-head'];
      if (isViewer) colClasses.push('is-viewer');
      if (p.solved) colClasses.push('is-solved');

      const initials = getInitials(pName);
      const avatarFontSize = hasCJK(initials) && initials.length > 1 ? '10.5px' : '12px';

      html += `
        <th class="${colClasses.join(' ')}">
          <div class="player-head-top">
            <div class="player-identity">
              <span class="avatar" style="background:${p.color.avatar};font-size:${avatarFontSize}">${escapeHtml(initials)}</span>
              <div class="player-name-wrap">
                <span class="player-name" title="${escapeHtml(pName)}">${escapeHtml(pName)}</span>
                ${isViewer ? `<span class="tag-you">${escapeHtml(t('youTag'))}</span>` : ''}
                ${p.isBot && !isViewer ? `<span class="tag-bot">${escapeHtml(t('botTag'))}</span>` : ''}
              </div>
            </div>
          </div>
          ${wordCardHtml}
          <div class="col-resize-handle" data-col-resize="1" title="${escapeHtml(t('colWidthResetTitle'))}"></div>
        </th>
      `;
    }

    html += '</tr>';
    els.gridHead.innerHTML = html;
  }

  // ---------- Rendering: 4-Option Vote Summary Pills ----------
  function renderVoteSummary(votesObj) {
    const groups = { yes: [], no: [], unsure: [], violation: [] };
    for (const [voterId, val] of Object.entries(votesObj || {})) {
      if (groups[val]) {
        const voter = B.getPlayer(state, voterId);
        if (voter) groups[val].push(voter);
      }
    }

    const order = [
      { key: 'yes', label: t('voteYes') },
      { key: 'no', label: t('voteNo') },
      { key: 'unsure', label: t('voteUnsure') },
      { key: 'violation', label: t('voteViolation') },
    ];

    const pills = [];
    for (const item of order) {
      const list = groups[item.key];
      if (list.length === 0) continue;
      const tooltip = `${item.label}: ${list.map((v) => B.getPlayerName(v)).join(', ')}`;
      const dots = list
        .map((v) => {
          const vName = B.getPlayerName(v);
          return `<span class="voter-dot" style="background:${v.color.avatar}" title="${escapeHtml(vName)}">${escapeHtml(
            getTinyDotLabel(vName)
          )}</span>`;
        })
        .join('');
      pills.push(`
        <span class="vote-pill ${item.key}" title="${escapeHtml(tooltip)}">
          ${escapeHtml(item.label)} <strong>${list.length}</strong>
          <span class="voter-dots">${dots}</span>
        </span>
      `);
    }

    if (pills.length === 0) {
      return `<div class="vote-prompt-hint">${escapeHtml(t('noVotes'))}</div>`;
    }
    return `<div class="vote-summary">${pills.join('')}</div>`;
  }

  function render4OptionVoteButtons(actionName, targetId, myVote, disabledAttr) {
    return `
      <div class="vote-controls">
        <button type="button" class="vote-btn opt-yes ${myVote === 'yes' ? 'selected' : ''}"
          data-action="${actionName}" data-target="${escapeHtml(targetId)}" data-vote="yes" ${disabledAttr}>${escapeHtml(t('voteYes'))}</button>
        <button type="button" class="vote-btn opt-no ${myVote === 'no' ? 'selected' : ''}"
          data-action="${actionName}" data-target="${escapeHtml(targetId)}" data-vote="no" ${disabledAttr}>${escapeHtml(t('voteNo'))}</button>
        <button type="button" class="vote-btn opt-unsure ${myVote === 'unsure' ? 'selected' : ''}"
          data-action="${actionName}" data-target="${escapeHtml(targetId)}" data-vote="unsure" ${disabledAttr}>${escapeHtml(t('voteUnsure'))}</button>
        <button type="button" class="vote-btn opt-violation ${myVote === 'violation' ? 'selected' : ''}"
          data-action="${actionName}" data-target="${escapeHtml(targetId)}" data-vote="violation" ${disabledAttr}>${escapeHtml(t('voteViolation'))}</button>
      </div>
    `;
  }

  // ---------- Rendering: Phase 3 Follow-Up Block inside Cell ----------
  function renderFollowupBlock(turn, player, fu) {
    if (!fu || !fu.eligible) return '';
    const isViewerCol = player.id === state.viewerId;
    const fuText = I18N.pickText(fu.text);
    const playerWord = B.getPlayerWord(player);

    if (turn.phase === 'phase3_ask') {
      if (isViewerCol) {
        if (fu.lockedIn) {
          if (fu.skipped) {
            return `
              <div class="followup-divider">
                <div class="placeholder-row">
                  <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
                  <button class="btn btn-ghost btn-xs" data-action="unlock-phase3" type="button">${escapeHtml(t('editBtn'))}</button>
                </div>
                <span class="followup-skipped-note">${escapeHtml(t('followupSkipped'))}</span>
              </div>
            `;
          }
          return `
            <div class="followup-divider">
              <div class="placeholder-row">
                <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
                <button class="btn btn-ghost btn-xs" data-action="unlock-phase3" type="button">${escapeHtml(t('editBtn'))}</button>
              </div>
              <p class="question-text">“${escapeHtml(fuText)}”</p>
            </div>
          `;
        }
        return `
          <div class="followup-divider">
            <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
            <div class="phase1-placeholder">
              <div class="placeholder-row">
                <span>${escapeHtml(t('decidingTitle'))}</span>
              </div>
            </div>
          </div>
        `;
      } else {
        if (fu.lockedIn) {
          return `
            <div class="followup-divider">
              <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
              <div class="phase1-placeholder locked">
                <div class="placeholder-row">
                  <span>${escapeHtml(t('lockedInTitle'))}</span>
                  <span>✓</span>
                </div>
                <span>${escapeHtml(t('revealsInP3Ans'))}</span>
              </div>
            </div>
          `;
        }
        return `
          <div class="followup-divider">
            <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
            <div class="phase1-placeholder">
              <div class="placeholder-row">
                <span>${escapeHtml(t('decidingTitle'))}</span>
              </div>
            </div>
          </div>
        `;
      }
    }

    if (fu.skipped) {
      return `
        <div class="followup-divider">
          <span class="followup-skipped-note">${escapeHtml(t('followupSkipped'))}</span>
        </div>
      `;
    }

    if (turn.phase === 'phase3_answer') {
      const viewerSubmittedP3 = Boolean((turn.phase3Submitted || {})[state.viewerId]);
      if (isViewerCol || state.isObserver) {
        const answeredCount =
          typeof fu.answeredCount === 'number'
            ? fu.answeredCount
            : Object.keys(fu.votes || {}).length;
        const totalOthers = state.players.length - 1;
        return `
          <div class="followup-divider">
            <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
            <p class="question-text">“${escapeHtml(fuText)}”</p>
            <div class="awaiting-answers-note">${escapeHtml(t('collectingAnswers', answeredCount, totalOthers))}</div>
          </div>
        `;
      }
      const myVote = (fu.votes || {})[state.viewerId] || null;
      const disabledAttr = viewerSubmittedP3 ? 'disabled' : '';
      return `
        <div class="followup-divider">
          <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
          <p class="question-text">“${escapeHtml(fuText)}”</p>
          <div class="vote-prompt-hint">${t('answerForWord', escapeHtml(playerWord))}</div>
          ${render4OptionVoteButtons('vote3', player.id, myVote, disabledAttr)}
        </div>
      `;
    }

    // Completed
    return `
      <div class="followup-divider">
        <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
        <p class="question-text">“${escapeHtml(fuText)}”</p>
        ${renderVoteSummary(fu.votes)}
      </div>
    `;
  }

  // ---------- Rendering: Single Cell ----------
  function renderCell(turn, player) {
    const entry = turn.entries[player.id];
    const isViewerCol = player.id === state.viewerId;
    const isActiveTurn = turn.number === B.getCurrentTurn(state).number && state.status === 'playing';
    const entryText = B.getEntryText(entry);
    const playerWord = B.getPlayerWord(player);

    if (entry.skippedSolved) {
      return `
        <div class="solved-skip-cell">
          <span>${escapeHtml(t('solvedInTurn', player.solvedTurn))}</span>
        </div>
      `;
    }

    // ---- PHASE 1 ----
    if (turn.phase === 'phase1') {
      if (isViewerCol) {
        if (entry.lockedIn) {
          const kindLabel = entry.type === 'guess' ? t('kindGuess') : t('kindQuestion');
          const kindClass = entry.type === 'guess' ? 'kind-guess' : 'kind-ask';
          return `
            <div class="phase1-placeholder viewer-draft">
              <div class="placeholder-row">
                <span class="kind-badge ${kindClass}">${escapeHtml(t('yourKindLocked', kindLabel))}</span>
                <button class="btn btn-ghost btn-xs" data-action="unlock-phase1" type="button">${escapeHtml(t('editBtn'))}</button>
              </div>
              <p class="question-text">${escapeHtml(entryText)}</p>
            </div>
          `;
        }
        return `
          <div class="phase1-placeholder">
            <div class="placeholder-row">
              <span>${escapeHtml(t('decidingTitle'))}</span>
            </div>
          </div>
        `;
      } else {
        if (entry.lockedIn) {
          return `
            <div class="phase1-placeholder locked">
              <div class="placeholder-row">
                <span>${escapeHtml(t('lockedInTitle'))}</span>
                <span>✓</span>
              </div>
              <span>${escapeHtml(t('revealsInP2'))}</span>
            </div>
          `;
        }
        return `
          <div class="phase1-placeholder">
            <div class="placeholder-row">
              <span>${escapeHtml(t('decidingTitle'))}</span>
            </div>
          </div>
        `;
      }
    }

    // ---- PHASE 2 ----
    if (turn.phase === 'phase2') {
      const viewerSubmittedP2 = Boolean(turn.phase2Submitted[state.viewerId]);

      if (entry.type === 'ask') {
        let bottomBlock = '';
        if (isViewerCol || state.isObserver) {
          const answeredCount =
            typeof entry.answeredCount === 'number'
              ? entry.answeredCount
              : Object.keys(entry.votes || {}).length;
          const totalOthers = state.players.length - 1;
          bottomBlock = `
            <div class="awaiting-answers-note">
              ${escapeHtml(t('collectingAnswers', answeredCount, totalOthers))}
            </div>
          `;
        } else {
          const myVote = entry.votes[state.viewerId] || null;
          const disabledAttr = viewerSubmittedP2 ? 'disabled' : '';
          bottomBlock = `
            <div class="vote-prompt-hint">${t('answerForWord', escapeHtml(playerWord))}</div>
            ${render4OptionVoteButtons('vote', player.id, myVote, disabledAttr)}
          `;
        }

        return `
          <div class="cell-card">
            <div class="cell-kind-row">
              <span class="kind-badge kind-ask">${escapeHtml(t('kindQuestion'))}</span>
            </div>
            <p class="question-text">“${escapeHtml(entryText)}”</p>
            ${bottomBlock}
          </div>
        `;
      }

      if (entry.type === 'guess') {
        if (isViewerCol || state.isObserver) {
          return `
            <div class="cell-card">
              <div class="guess-box">
                <span class="kind-badge kind-guess">${escapeHtml(isViewerCol ? t('yourGuess') : t('kindGuess'))}</span>
                <p class="guess-word-text">${escapeHtml(entryText)}</p>
              </div>
              <div class="awaiting-answers-note">${escapeHtml(t('verifyingP2'))}</div>
            </div>
          `;
        }

        if (entry.autoMatched) {
          return `
            <div class="cell-card">
              <div class="guess-box guess-correct">
                <span class="kind-badge kind-guess">${escapeHtml(t('kindGuess'))}</span>
                <p class="guess-word-text">${escapeHtml(entryText)}</p>
                <div class="guess-verdict correct">${escapeHtml(t('exactMatchWith', playerWord))}</div>
              </div>
            </div>
          `;
        }

        const myVote = entry.votes[state.viewerId] || null;
        const disabledAttr = viewerSubmittedP2 ? 'disabled' : '';
        return `
          <div class="cell-card">
            <div class="guess-box">
              <span class="kind-badge kind-guess">${escapeHtml(t('kindGuess'))}</span>
              <p class="guess-word-text">${escapeHtml(entryText)}</p>
            </div>
            <div class="vote-prompt-hint">${t('doesThisMatch', escapeHtml(playerWord))}</div>
            <div class="vote-controls two-col">
              <button type="button" class="vote-btn opt-yes ${myVote === 'correct' ? 'selected' : ''}"
                data-action="vote" data-target="${escapeHtml(player.id)}" data-vote="correct" ${disabledAttr}>${escapeHtml(t('voteCorrect'))}</button>
              <button type="button" class="vote-btn opt-no ${myVote === 'wrong' ? 'selected' : ''}"
                data-action="vote" data-target="${escapeHtml(player.id)}" data-vote="wrong" ${disabledAttr}>${escapeHtml(t('voteWrong'))}</button>
            </div>
          </div>
        `;
      }
    }

    // ---- PHASE 3 OR COMPLETED ROW ----
    if (entry.type === 'ask') {
      return `
        <div class="cell-card">
          <div class="cell-kind-row">
            <span class="kind-badge kind-ask">${escapeHtml(t('kindQuestion'))}</span>
          </div>
          <p class="question-text">“${escapeHtml(entryText)}”</p>
          ${renderVoteSummary(entry.votes)}
          ${renderFollowupBlock(turn, player, entry.followup)}
        </div>
      `;
    }

    if (entry.type === 'guess') {
      const correct = Boolean(entry.guessCorrect);
      return `
        <div class="cell-card">
          <div class="guess-box ${correct ? 'guess-correct' : 'guess-wrong'}">
            <span class="kind-badge kind-guess">${escapeHtml(t('kindGuess'))}</span>
            <p class="guess-word-text">${escapeHtml(entryText)}</p>
            <div class="guess-verdict ${correct ? 'correct' : 'wrong'}">
              ${escapeHtml(correct ? t('verdictCorrect') : t('verdictWrong'))}
            </div>
          </div>
        </div>
      `;
    }

    return isActiveTurn ? '' : '<span class="vote-prompt-hint">—</span>';
  }

  // ---------- Rendering: Grid Body ----------
  function renderGridBody() {
    if (!state || !state.turns || !state.turns.length) return;
    const activeTurnNum = B.getCurrentTurn(state).number;
    let html = '';

    for (const turn of state.turns) {
      const isActive = turn.number === activeTurnNum && state.status === 'playing';

      html += `<tr class="turn-row ${isActive ? 'is-active-row' : ''}">`;
      html += `
        <td class="turn-label-cell">
          <span class="turn-num-main">${turn.number}</span>
        </td>
      `;

      for (const p of state.players) {
        const isViewer = p.id === state.viewerId;
        html += `<td class="${isViewer ? 'col-viewer' : ''}">${renderCell(turn, p)}</td>`;
      }

      html += '</tr>';
    }

    els.gridBody.innerHTML = html;
  }

  // ---------- Rendering: Bottom Action Dock ----------
  function findNextWaitingHuman(turn) {
    if (appMode !== 'local') return null;
    if (turn.phase === 'phase1') {
      return state.players.find(
        (p) => !p.isBot && p.id !== state.viewerId && !turn.entries[p.id].lockedIn
      );
    }
    if (turn.phase === 'phase2') {
      return state.players.find(
        (p) => !p.isBot && p.id !== state.viewerId && !turn.phase2Submitted[p.id]
      );
    }
    if (turn.phase === 'phase3_ask') {
      return state.players.find(
        (p) =>
          !p.isBot &&
          p.id !== state.viewerId &&
          turn.entries[p.id].followup &&
          turn.entries[p.id].followup.eligible &&
          !turn.entries[p.id].followup.lockedIn
      );
    }
    if (turn.phase === 'phase3_answer') {
      return state.players.find(
        (p) => !p.isBot && p.id !== state.viewerId && !(turn.phase3Submitted || {})[p.id]
      );
    }
    return null;
  }

  function hasPendingBots(turn) {
    if (appMode !== 'local') return false;
    if (turn.phase === 'phase1') {
      return state.players.some((p) => p.isBot && !turn.entries[p.id].lockedIn);
    }
    if (turn.phase === 'phase2') {
      return state.players.some((p) => p.isBot && !turn.phase2Submitted[p.id]);
    }
    if (turn.phase === 'phase3_ask') {
      return state.players.some(
        (p) =>
          p.isBot &&
          turn.entries[p.id].followup &&
          turn.entries[p.id].followup.eligible &&
          !turn.entries[p.id].followup.lockedIn
      );
    }
    if (turn.phase === 'phase3_answer') {
      return state.players.some((p) => p.isBot && !(turn.phase3Submitted || {})[p.id]);
    }
    return false;
  }

  function renderActionDock() {
    if (!state || !state.turns || !state.turns.length) return;
    const turn = B.getCurrentTurn(state);
    const isObserver = Boolean(state.isObserver);
    const viewer = isObserver ? null : B.getPlayer(state, state.viewerId);
    const viewerName = viewer ? B.getPlayerName(viewer) : '';
    const viewerWord = viewer ? B.getPlayerWord(viewer) : '';
    const isHost = appMode === 'online' ? state.viewerId === state.hostId : true;
    const sep = I18N.getLang() === 'zh' ? '、' : ', ';

    // ---- GAME FINISHED ----
    if (state.status === 'finished') {
      const winners = state.players
        .filter((p) => p.solved)
        .sort((a, b) => a.solveRank - b.solveRank)
        .map((p) => B.getPlayerName(p))
        .join(sep);

      const primaryBtnHtml =
        appMode === 'online'
          ? isHost
            ? `<button class="btn btn-primary" data-action="rematch" type="button">${escapeHtml(t('returnLobbyBtn'))}</button>`
            : `<span class="lobby-wait-note">${escapeHtml(isObserver ? t('observerFinishedSub') : t('waitingHostRematch'))}</span>`
          : `<button class="btn btn-primary" data-action="open-setup" type="button">${escapeHtml(t('playAgainBtn'))}</button>`;

      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <div class="dock-status-bar">
            <div class="dock-status-info">
              <span class="dock-status-title">${escapeHtml(t('gameCompleteTitle'))}</span>
              <span class="dock-status-sub">${escapeHtml(t('gameCompleteSub', winners, state.solvedCount, state.winTarget, state.turns.length))}</span>
            </div>
            <div class="dock-actions">
              <button class="btn btn-secondary" data-action="show-end-modal" type="button">${escapeHtml(t('viewPodiumBtn'))}</button>
              ${primaryBtnHtml}
            </div>
          </div>
        </div>
      `;
      return;
    }

    // ---- OBSERVER VIEW (ONGOING GAME) ----
    if (isObserver || !viewer) {
      let phaseLabel = t('phaseLabel1');
      let waitingNames = [];
      if (turn.phase === 'phase1') {
        phaseLabel = t('phaseLabel1');
        waitingNames = state.players
          .filter((p) => !turn.entries[p.id].lockedIn)
          .map((p) => B.getPlayerName(p));
      } else if (turn.phase === 'phase2') {
        phaseLabel = t('phaseLabel2');
        waitingNames = state.players
          .filter((p) => !turn.phase2Submitted[p.id])
          .map((p) => B.getPlayerName(p));
      } else if (turn.phase === 'phase3_ask') {
        phaseLabel = t('phaseLabel3Ask');
        waitingNames = B.getPhase3EligiblePlayers(state, turn)
          .filter((p) => !turn.entries[p.id].followup.lockedIn)
          .map((p) => B.getPlayerName(p));
      } else if (turn.phase === 'phase3_answer') {
        phaseLabel = t('phaseLabel3Ans');
        waitingNames = state.players
          .filter((p) => !(turn.phase3Submitted || {})[p.id])
          .map((p) => B.getPlayerName(p));
      }

      const subParts = [t('observerDockSub')];
      if (waitingNames.length) subParts.push(t('waitingFor', waitingNames.join(sep)));

      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <div class="dock-status-bar">
            <div class="dock-status-info">
              <span class="dock-status-title">${escapeHtml(t('observerDockTitle', turn.number, phaseLabel))}</span>
              <span class="dock-status-sub">${escapeHtml(subParts.join(' · '))}</span>
            </div>
            <div class="dock-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">${escapeHtml(t('rulesBtn'))}</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // ---- PHASE 1 ----
    if (turn.phase === 'phase1') {
      const entry = turn.entries[viewer.id];

      if (entry.skippedSolved) {
        const nextHuman = findNextWaitingHuman(turn);
        const botsPending = hasPendingBots(turn);
        els.actionDock.innerHTML = `
          <div class="dock-inner">
            <div class="dock-status-bar">
              <div class="dock-status-info">
                <span class="dock-status-title">${escapeHtml(t('alreadySolvedTitle', viewerWord))}</span>
                <span class="dock-status-sub">${escapeHtml(t('alreadySolvedSub'))}</span>
              </div>
              <div class="dock-actions">
                ${
                  nextHuman
                    ? `<button class="btn btn-secondary" data-action="switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
                    : ''
                }
                ${
                  botsPending
                    ? `<button class="btn btn-primary" data-action="run-bots" type="button">${escapeHtml(t('runBotsBtn'))}</button>`
                    : ''
                }
              </div>
            </div>
          </div>
        `;
        return;
      }

      if (entry.lockedIn) {
        const waitingNames = state.players
          .filter((p) => !turn.entries[p.id].lockedIn)
          .map((p) => B.getPlayerName(p));
        const nextHuman = findNextWaitingHuman(turn);
        const botsPending = hasPendingBots(turn);

        els.actionDock.innerHTML = `
          <div class="dock-inner">
            <div class="dock-status-bar">
              <div class="dock-status-info">
                <span class="dock-status-title">${escapeHtml(t('lockedDockTitle', viewerName, turn.number))}</span>
                <span class="dock-status-sub">${escapeHtml(t('waitingFor', waitingNames.join(sep)))}</span>
              </div>
              <div class="dock-actions">
                <button class="btn btn-ghost" data-action="unlock-phase1" type="button">${escapeHtml(t('editChoiceBtn'))}</button>
                ${
                  nextHuman
                    ? `<button class="btn btn-primary" data-action="switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
                    : ''
                }
                ${
                  botsPending
                    ? `<button class="btn btn-secondary" data-action="run-bots" type="button">${escapeHtml(t('simulateBotsBtn'))}</button>`
                    : ''
                }
              </div>
            </div>
          </div>
        `;
        return;
      }

      const draft = getDraft(viewer.id);
      const isGuess = draft.mode === 'guess';

      const activeInput = document.getElementById('phase1Input');
      const preserveFocus = activeInput && document.activeElement === activeInput;
      const selStart = preserveFocus ? activeInput.selectionStart : null;
      const selEnd = preserveFocus ? activeInput.selectionEnd : null;

      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <form class="dock-form" id="phase1Form">
            <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">
              ${escapeHtml(t('rulesBtn'))}
            </button>
            <div class="mode-toggle" role="tablist">
              <button type="button" class="mode-btn ${!isGuess ? 'active' : ''}" data-action="set-mode" data-mode="ask">
                ${escapeHtml(t('modeAsk'))}
              </button>
              <button type="button" class="mode-btn ${isGuess ? 'active guess-mode' : ''}" data-action="set-mode" data-mode="guess">
                ${escapeHtml(t('modeGuess'))}
              </button>
            </div>
            <input
              id="phase1Input"
              class="dock-input ${isGuess ? 'guess-input' : ''}"
              type="text"
              autocomplete="off"
              maxlength="140"
              value="${escapeHtml(draft.text)}"
              placeholder="${escapeHtml(isGuess ? t('placeholderGuess') : t('placeholderAsk'))}"
            />
            <button class="btn btn-primary" id="phase1SubmitBtn" type="submit" ${draft.text.trim() ? '' : 'disabled'}>
              ${escapeHtml(isGuess ? t('lockGuessBtn') : t('lockQuestionBtn'))}
            </button>
          </form>
        </div>
      `;

      if (preserveFocus) {
        const newInput = document.getElementById('phase1Input');
        if (newInput) {
          newInput.focus();
          if (selStart !== null) newInput.setSelectionRange(selStart, selEnd);
        }
      }
      return;
    }

    // ---- PHASE 2 ----
    if (turn.phase === 'phase2') {
      const targets = B.getTargetsForPhase2(state, turn, viewer.id);
      const answered = targets.filter((item) => Boolean(item.entry.votes[viewer.id])).length;
      const total = targets.length;
      const submitted = Boolean(turn.phase2Submitted[viewer.id]);

      if (submitted) {
        const waitingNames = state.players
          .filter((p) => !turn.phase2Submitted[p.id])
          .map((p) => B.getPlayerName(p));
        const nextHuman = findNextWaitingHuman(turn);
        const botsPending = hasPendingBots(turn);

        els.actionDock.innerHTML = `
          <div class="dock-inner">
            <div class="dock-status-bar">
              <div class="dock-status-info">
                <span class="dock-status-title">${escapeHtml(t('p2SubmittedTitle', viewerName))}</span>
                <span class="dock-status-sub">${escapeHtml(t('waitingFor', waitingNames.join(sep)))}</span>
              </div>
              <div class="dock-actions">
                ${
                  nextHuman
                    ? `<button class="btn btn-primary" data-action="switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
                    : ''
                }
                ${
                  botsPending
                    ? `<button class="btn btn-secondary" data-action="run-bots" type="button">${escapeHtml(t('simulateBotAnswersBtn'))}</button>`
                    : ''
                }
              </div>
            </div>
          </div>
        `;
        return;
      }

      const ready = answered === total;
      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <div class="dock-status-bar">
            <div class="dock-status-info">
              <span class="dock-status-title">${escapeHtml(t('p2DockTitle', turn.number))}</span>
              <span class="dock-status-sub">${t('p2DockSub', answered, total)}</span>
            </div>
            <div class="dock-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">${escapeHtml(t('rulesBtn'))}</button>
              <button class="btn btn-primary" data-action="submit-phase2" type="button" ${ready ? '' : 'disabled'}>
                ${escapeHtml(ready ? t('submitAnswersReady', answered, total) : t('submitAnswersWait', answered, total))}
              </button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // ---- PHASE 3: ASK FOLLOW-UP ----
    if (turn.phase === 'phase3_ask') {
      const fu = turn.entries[viewer.id].followup;
      const isEligible = Boolean(fu && fu.eligible);

      if (isEligible && !fu.lockedIn) {
        const draft = getDraft(viewer.id);
        const activeInput = document.getElementById('phase3Input');
        const preserveFocus = activeInput && document.activeElement === activeInput;
        const selStart = preserveFocus ? activeInput.selectionStart : null;
        const selEnd = preserveFocus ? activeInput.selectionEnd : null;

        els.actionDock.innerHTML = `
          <div class="dock-inner">
            <form class="dock-form" id="phase3Form">
              <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">
                ${escapeHtml(t('rulesBtn'))}
              </button>
              <span class="kind-badge kind-followup">${escapeHtml(t('kindFollowup'))}</span>
              <input
                id="phase3Input"
                class="dock-input"
                type="text"
                autocomplete="off"
                maxlength="140"
                value="${escapeHtml(draft.followupText || '')}"
                placeholder="${escapeHtml(t('placeholderFollowup'))}"
              />
              <button class="btn btn-secondary" data-action="skip-phase3" type="button">
                ${escapeHtml(t('skipFollowupBtn'))}
              </button>
              <button class="btn btn-primary" id="phase3SubmitBtn" type="submit" ${(draft.followupText || '').trim() ? '' : 'disabled'}>
                ${escapeHtml(t('lockFollowupBtn'))}
              </button>
            </form>
          </div>
        `;
        if (preserveFocus) {
          const newInput = document.getElementById('phase3Input');
          if (newInput) {
            newInput.focus();
            if (selStart !== null) newInput.setSelectionRange(selStart, selEnd);
          }
        }
        return;
      }

      const waitingNames = B.getPhase3EligiblePlayers(state, turn)
        .filter((p) => !turn.entries[p.id].followup.lockedIn)
        .map((p) => B.getPlayerName(p));
      const nextHuman = findNextWaitingHuman(turn);
      const botsPending = hasPendingBots(turn);

      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <div class="dock-status-bar">
            <div class="dock-status-info">
              <span class="dock-status-title">${escapeHtml(t('p3AskWaitTitle', turn.number))}</span>
              <span class="dock-status-sub">${escapeHtml(t('p3AskWaitSub', waitingNames.join(sep)))}</span>
            </div>
            <div class="dock-actions">
              ${
                isEligible && fu.lockedIn
                  ? `<button class="btn btn-ghost" data-action="unlock-phase3" type="button">${escapeHtml(t('editChoiceBtn'))}</button>`
                  : ''
              }
              ${
                nextHuman
                  ? `<button class="btn btn-primary" data-action="switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
                  : ''
              }
              ${
                botsPending
                  ? `<button class="btn btn-secondary" data-action="run-bots" type="button">${escapeHtml(t('simulateBotsBtn'))}</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
      return;
    }

    // ---- PHASE 3: ANSWER FOLLOW-UPS ----
    if (turn.phase === 'phase3_answer') {
      const targets = B.getTargetsForPhase3Answer(state, turn, viewer.id);
      const answered = targets.filter((item) => Boolean((item.followup.votes || {})[viewer.id])).length;
      const total = targets.length;
      const submitted = Boolean((turn.phase3Submitted || {})[viewer.id]);

      if (submitted) {
        const waitingNames = state.players
          .filter((p) => !(turn.phase3Submitted || {})[p.id])
          .map((p) => B.getPlayerName(p));
        const nextHuman = findNextWaitingHuman(turn);
        const botsPending = hasPendingBots(turn);

        els.actionDock.innerHTML = `
          <div class="dock-inner">
            <div class="dock-status-bar">
              <div class="dock-status-info">
                <span class="dock-status-title">${escapeHtml(t('p2SubmittedTitle', viewerName))}</span>
                <span class="dock-status-sub">${escapeHtml(t('waitingFor', waitingNames.join(sep)))}</span>
              </div>
              <div class="dock-actions">
                ${
                  nextHuman
                    ? `<button class="btn btn-primary" data-action="switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
                    : ''
                }
                ${
                  botsPending
                    ? `<button class="btn btn-secondary" data-action="run-bots" type="button">${escapeHtml(t('simulateBotAnswersBtn'))}</button>`
                    : ''
                }
              </div>
            </div>
          </div>
        `;
        return;
      }

      const ready = answered === total;
      els.actionDock.innerHTML = `
        <div class="dock-inner">
          <div class="dock-status-bar">
            <div class="dock-status-info">
              <span class="dock-status-title">✨ ${escapeHtml(t('p3AnsDockTitle', turn.number))}</span>
              <span class="dock-status-sub">${t('p3AnsDockSub', answered, total, turn.number)}</span>
            </div>
            <div class="dock-actions">
              <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">${escapeHtml(t('rulesBtn'))}</button>
              <button class="btn btn-primary" data-action="submit-phase3-answer" type="button" ${ready ? '' : 'disabled'}>
                ${escapeHtml(ready ? t('submitAnswersReady', answered, total) : t('submitAnswersWait', answered, total))}
              </button>
            </div>
          </div>
        </div>
      `;
    }
  }

  // ---------- Rendering: End Modal ----------
  function renderEndModal() {
    if (!state || state.status !== 'finished' || endModalDismissed) {
      els.endModal.classList.add('hidden');
      return;
    }

    const isHost = appMode === 'online' ? state.viewerId === state.hostId : true;
    els.endTitle.textContent = t('endTitle');
    els.inspectBoardBtn.textContent = t('inspectBoardBtn');
    els.playAgainBtn.textContent = appMode === 'online' ? t('returnLobbyBtn') : t('newRoundBtn');
    els.playAgainBtn.classList.toggle('hidden', appMode === 'online' && !isHost);

    const sorted = state.players.slice().sort((a, b) => {
      if (a.solved && !b.solved) return -1;
      if (!a.solved && b.solved) return 1;
      if (a.solved && b.solved) return a.solveRank - b.solveRank;
      return 0;
    });

    els.endSubtitle.textContent = t('endSubtitle', state.solvedCount, state.winTarget, state.turns.length);

    els.podiumList.innerHTML = sorted
      .map((p) => {
        const pName = B.getPlayerName(p);
        const pWord = B.getPlayerWord(p);
        const rankLabel = p.solved ? t('podiumRank', p.solveRank, p.solvedTurn) : t('statusUnsolved');
        const initials = getInitials(pName);
        const avatarFontSize = hasCJK(initials) && initials.length > 1 ? '10.5px' : '12px';
        return `
          <div class="podium-row ${p.solved ? 'winner' : ''}">
            <div class="podium-left">
              <span class="avatar" style="background:${p.color.avatar};font-size:${avatarFontSize}">${escapeHtml(initials)}</span>
              <div>
                <div style="font-weight:700;font-size:14px;">${escapeHtml(pName)}</div>
                <span class="podium-rank">${escapeHtml(rankLabel)}</span>
              </div>
            </div>
            <div class="podium-word">${escapeHtml(pWord)}</div>
          </div>
        `;
      })
      .join('');

    els.endModal.classList.remove('hidden');
  }

  // ---------- Rendering: Local Demo Setup Modal ----------
  function renderSetupModal() {
    els.setupTitle.textContent = t('setupTitle');
    els.setupSubtitle.textContent = t('setupSubtitle');
    els.playersFieldLabel.textContent = t('playersLabel');
    els.addPlayerBtn.textContent = t('addPlayerBtn');
    els.playersHint.innerHTML = t('playersHint');
    els.wordPackFieldLabel.textContent = t('wordPackLabel');
    els.endCondFieldLabel.textContent = t('endCondLabel');
    els.endCondHint.textContent = t('endCondHint');
    els.loadSampleBtn.textContent = t('loadDemoBtn');
    els.cancelSetupBtn.textContent = t('cancelBtn');
    els.startGameBtn.textContent = t('startGameBtn');

    const packs = Object.values(B.WORD_PACKS);
    els.packSelect.innerHTML = packs
      .map(
        (pk) =>
          `<option value="${escapeHtml(pk.id)}" ${pk.id === setupDraft.packId ? 'selected' : ''}>${escapeHtml(
            I18N.pickText(pk.name)
          )}</option>`
      )
      .join('');
    const currentPack = B.WORD_PACKS[setupDraft.packId] || B.WORD_PACKS.mixed;
    els.packDesc.textContent = I18N.pickText(currentPack.description);

    setupDraft.winTarget = Math.max(1, Math.min(setupDraft.winTarget, setupDraft.players.length));
    els.winTargetVal.textContent = String(setupDraft.winTarget);
    els.winTargetUnit.textContent = t('endCondUnit', setupDraft.winTarget);
    els.winTargetDec.disabled = setupDraft.winTarget <= 1;
    els.winTargetInc.disabled = setupDraft.winTarget >= setupDraft.players.length;

    els.addPlayerBtn.disabled = setupDraft.players.length >= 8;
    els.playerSetupList.innerHTML = setupDraft.players
      .map((p, idx) => {
        const color = B.PLAYER_COLORS[idx % B.PLAYER_COLORS.length];
        const canRemove = setupDraft.players.length > 2;
        const initials = getInitials(p.name);
        const avatarFontSize = hasCJK(initials) && initials.length > 1 ? '10.5px' : '12px';
        return `
          <div class="player-setup-row">
            <span class="avatar" style="background:${color.avatar};font-size:${avatarFontSize}">${escapeHtml(initials)}</span>
            <input
              type="text"
              class="player-setup-input"
              data-setup-name="${idx}"
              value="${escapeHtml(p.name)}"
              maxlength="24"
              placeholder="${escapeHtml(t('playerPlaceholder', idx + 1))}"
            />
            <button
              type="button"
              class="bot-toggle-btn ${p.isBot ? 'is-bot' : ''}"
              data-setup-bot="${idx}"
            >
              ${escapeHtml(p.isBot ? t('botLabel') : t('humanLabel'))}
            </button>
            <button
              type="button"
              class="icon-btn"
              data-setup-remove="${idx}"
              ${canRemove ? '' : 'disabled'}
              aria-label="Remove player"
            >✕</button>
          </div>
        `;
      })
      .join('');
  }

  // ---------- Rendering: Word-Prepare Stage ----------
  function getViewerPrepareVote(targetId) {
    if (!state) return null;
    if (appMode === 'online') {
      return (state.prepareMyVotes || {})[targetId] || null;
    }
    return ((state.prepareVotes || {})[targetId] || {})[state.viewerId] || null;
  }

  function renderPrepareView() {
    if (!state || state.status !== 'preparing') return;

    const viewerId = state.viewerId;
    const isObserver = Boolean(state.isObserver);
    const submitted = isObserver || Boolean((state.prepareSubmitted || {})[viewerId]);
    const targets = isObserver
      ? []
      : state.players.filter((p) => p.id !== viewerId && !p.wordConfirmed);
    const sep = I18N.getLang() === 'zh' ? '、' : ', ';

    els.prepareKicker.textContent = t('prepareKicker', state.prepareRound || 1);
    els.prepareTitle.textContent = isObserver ? t('observerPrepareTitle') : t('prepareTitle');
    els.prepareSub.textContent = isObserver ? t('observerPrepareSub') : t('prepareSub');

    els.prepareGrid.innerHTML = state.players
      .map((p) => {
        const isSelf = p.id === viewerId;
        const pName = B.getPlayerName(p);
        const pWord = B.getPlayerWord(p);
        const initials = getInitials(pName);
        const avatarFontSize = hasCJK(initials) && initials.length > 1 ? '10.5px' : '12px';

        const classes = ['prepare-card'];
        if (isSelf || isObserver) classes.push('is-self');
        if (p.wordConfirmed) classes.push('is-confirmed');
        else if (p.justReplaced && !isSelf) classes.push('is-replaced');

        let bottomHtml = '';
        if (isObserver) {
          bottomHtml = p.wordConfirmed
            ? `<div class="prepare-badge-ok">${escapeHtml(t('prepareConfirmedBadge'))}</div>`
            : `<div class="prepare-self-note">${escapeHtml(t('observerPrepareChecking'))}</div>`;
        } else if (isSelf) {
          bottomHtml = `<div class="prepare-self-note">${escapeHtml(t('prepareSelfNote'))}</div>`;
        } else if (p.wordConfirmed) {
          bottomHtml = `<div class="prepare-badge-ok">${escapeHtml(t('prepareConfirmedBadge'))}</div>`;
        } else {
          const myVote = getViewerPrepareVote(p.id);
          const disabledAttr = submitted ? 'disabled' : '';
          bottomHtml = `
            <div class="vote-controls two-col">
              <button type="button" class="vote-btn opt-yes ${myVote === 'know' ? 'selected' : ''}"
                data-action="prepare-vote" data-target="${escapeHtml(p.id)}" data-vote="know" ${disabledAttr}>${escapeHtml(t('prepareKnowBtn'))}</button>
              <button type="button" class="vote-btn opt-no ${myVote === 'unknown' ? 'selected' : ''}"
                data-action="prepare-vote" data-target="${escapeHtml(p.id)}" data-vote="unknown" ${disabledAttr}>${escapeHtml(t('prepareUnknownBtn'))}</button>
            </div>
          `;
        }

        return `
          <div class="${classes.join(' ')}">
            <div class="prepare-card-head">
              <div class="player-identity">
                <span class="avatar" style="background:${p.color.avatar};font-size:${avatarFontSize}">${escapeHtml(initials)}</span>
                <div class="player-name-wrap">
                  <span class="player-name">${escapeHtml(pName)}</span>
                  ${isSelf ? `<span class="tag-you">${escapeHtml(t('youTag'))}</span>` : ''}
                  ${p.isBot && !isSelf ? `<span class="tag-bot">${escapeHtml(t('botTag'))}</span>` : ''}
                </div>
              </div>
              ${!isSelf && p.justReplaced && !p.wordConfirmed ? `<span class="prepare-badge-new">${escapeHtml(t('prepareNewWordBadge'))}</span>` : ''}
            </div>
            <div class="prepare-word-display">${isSelf || isObserver ? '?' : escapeHtml(pWord)}</div>
            ${bottomHtml}
          </div>
        `;
      })
      .join('');

    if (isObserver) {
      const waitingNames = state.players
        .filter((p) => !(state.prepareSubmitted || {})[p.id])
        .map((p) => B.getPlayerName(p));
      els.prepareFooter.innerHTML = `
        <div class="dock-status-info">
          <span class="dock-status-title">${escapeHtml(t('observerPrepareTitle'))}</span>
          <span class="dock-status-sub">${escapeHtml(t('waitingFor', waitingNames.join(sep)))}</span>
        </div>
        <div class="dock-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="toggle-rules">${escapeHtml(t('rulesBtn'))}</button>
        </div>
      `;
      return;
    }

    if (submitted) {
      const waitingNames = state.players
        .filter((p) => !(state.prepareSubmitted || {})[p.id])
        .map((p) => B.getPlayerName(p));
      const nextHuman =
        appMode === 'local'
          ? state.players.find(
              (p) => !p.isBot && p.id !== viewerId && !(state.prepareSubmitted || {})[p.id]
            )
          : null;

      els.prepareFooter.innerHTML = `
        <div class="dock-status-info">
          <span class="dock-status-title">${escapeHtml(targets.length === 0 ? t('prepareAutoSkipped') : t('prepareSubmittedTitle'))}</span>
          <span class="dock-status-sub">${escapeHtml(t('waitingFor', waitingNames.join(sep)))}</span>
        </div>
        <div class="dock-actions">
          ${
            nextHuman
              ? `<button class="btn btn-primary" data-action="prepare-switch-pov" data-player="${escapeHtml(nextHuman.id)}" type="button">${escapeHtml(t('switchSeatBtn', B.getPlayerName(nextHuman)))}</button>`
              : ''
          }
        </div>
      `;
    } else {
      const answered = targets.filter((p) => Boolean(getViewerPrepareVote(p.id))).length;
      const total = targets.length;
      const ready = answered === total;
      els.prepareFooter.innerHTML = `
        <div class="dock-status-info">
          <span class="dock-status-title">${escapeHtml(t('prepareProgress', answered, total))}</span>
        </div>
        <div class="dock-actions">
          <button class="btn btn-secondary" data-action="prepare-know-all" type="button">${escapeHtml(t('prepareKnowAllBtn'))}</button>
          <button class="btn btn-primary" data-action="prepare-submit" type="button" ${ready ? '' : 'disabled'}>
            ${escapeHtml(ready ? t('prepareConfirmBtn', answered, total) : t('prepareWaitConfirmBtn', answered, total))}
          </button>
        </div>
      `;
    }
  }

  // ---------- Master Render ----------
  function renderAll() {
    renderTopbarAndViews();
    renderMenuView();
    renderLobbyView();
    renderPrepareView();
    if (state && (state.status === 'playing' || state.status === 'finished')) {
      renderGridHead();
      renderGridBody();
      renderActionDock();
      renderEndModal();
    } else {
      els.endModal.classList.add('hidden');
    }
    if (!els.setupModal.classList.contains('hidden')) {
      renderSetupModal();
    }
  }

  // ---------- Local Demo Bot Helpers ----------
  function maybeAutoRunBotsLocal() {
    if (appMode !== 'local' || !state) return;
    const turn = B.getCurrentTurn(state);
    if (!turn || state.status !== 'playing') return;

    if (turn.phase === 'phase1') {
      const humansPending = state.players.some(
        (p) => !p.isBot && !turn.entries[p.id].lockedIn
      );
      if (!humansPending && hasPendingBots(turn)) {
        setTimeout(() => {
          B.runBotsForPhase1(state);
          renderAll();
          showToast(t('toastP2Started'));
          scrollToBottomOfGrid();
          maybePrepopulateBotPhase2Local();
        }, 320);
      }
    } else if (turn.phase === 'phase2') {
      const humansPending = state.players.some(
        (p) => !p.isBot && !turn.phase2Submitted[p.id]
      );
      if (!humansPending && hasPendingBots(turn)) {
        setTimeout(() => {
          const prevTurnNum = turn.number;
          B.runBotsForPhase2(state);
          handlePostPhase2Local(prevTurnNum);
          renderAll();
          scrollToBottomOfGrid();
        }, 320);
      }
    } else if (turn.phase === 'phase3_ask') {
      const humansPending = B.getPhase3EligiblePlayers(state, turn).some(
        (p) => !p.isBot && !turn.entries[p.id].followup.lockedIn
      );
      if (!humansPending && hasPendingBots(turn)) {
        setTimeout(() => {
          B.runBotsForPhase3Ask(state);
          renderAll();
          if (B.getCurrentTurn(state).phase === 'phase3_answer') {
            showToast(t('toastP3AnsStarted'));
            maybePrepopulateBotPhase3AnswerLocal();
          }
          scrollToBottomOfGrid();
        }, 320);
      }
    } else if (turn.phase === 'phase3_answer') {
      const humansPending = state.players.some(
        (p) => !p.isBot && !(turn.phase3Submitted || {})[p.id]
      );
      if (!humansPending && hasPendingBots(turn)) {
        setTimeout(() => {
          const prevTurnNum = turn.number;
          B.runBotsForPhase3Answer(state);
          handlePostTurnNotificationLocal(prevTurnNum);
          renderAll();
          scrollToBottomOfGrid();
        }, 320);
      }
    }
  }

  function maybePrepopulateBotPhase2Local() {
    if (appMode !== 'local') return;
    const turn = B.getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase2' || state.status !== 'playing') return;
    const humansPending = state.players.some((p) => !p.isBot && !turn.phase2Submitted[p.id]);
    if (humansPending && hasPendingBots(turn)) {
      B.runBotsForPhase2(state);
      renderAll();
    }
  }

  function maybePrepopulateBotPhase3AnswerLocal() {
    if (appMode !== 'local') return;
    const turn = B.getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_answer' || state.status !== 'playing') return;
    const humansPending = state.players.some((p) => !p.isBot && !(turn.phase3Submitted || {})[p.id]);
    if (humansPending && hasPendingBots(turn)) {
      B.runBotsForPhase3Answer(state);
      renderAll();
    }
  }

  function handlePostPhase2Local(prevTurnNum) {
    const curTurn = B.getCurrentTurn(state);
    if (state.status === 'finished') {
      endModalDismissed = false;
      showToast(t('toastGameFinished'));
    } else if (curTurn.phase === 'phase3_ask') {
      const sep = I18N.getLang() === 'zh' ? '、' : ' & ';
      const names = B.getPhase3EligiblePlayers(state, curTurn)
        .map((p) => B.getPlayerName(p))
        .join(sep);
      showToast(t('toastP3AskStarted', names), 4500);
      maybeAutoRunBotsLocal();
    } else {
      handlePostTurnNotificationLocal(prevTurnNum);
    }
  }

  function handlePostTurnNotificationLocal(prevTurnNum) {
    if (state.status === 'finished') {
      endModalDismissed = false;
      showToast(t('toastGameFinished'));
    } else if (state.lastEvent && state.lastEvent.type === 'turn_completed') {
      const ids = state.lastEvent.newlySolvedIds || [];
      if (ids.length > 0) {
        const names = ids
          .map((id) => B.getPlayerName(B.getPlayer(state, id)))
          .join(I18N.getLang() === 'zh' ? '、' : ' & ');
        showToast(t('toastTurnSolved', names, prevTurnNum + 1));
      } else {
        showToast(t('toastTurnDone', prevTurnNum, prevTurnNum + 1));
      }
    }
  }

  // ---------- Event Listeners: Menu & Room Create / Join ----------
  els.nicknameInput.addEventListener('input', () => {
    setMenuError('');
    saveNickname(els.nicknameInput.value.trim());
  });

  els.createPackSelect.addEventListener('change', (e) => {
    menuCreateConfig.packId = e.target.value;
  });

  els.createWinDec.addEventListener('click', () => {
    menuCreateConfig.winTarget = Math.max(1, menuCreateConfig.winTarget - 1);
    renderMenuView();
  });

  els.createWinInc.addEventListener('click', () => {
    menuCreateConfig.winTarget = Math.min(8, menuCreateConfig.winTarget + 1);
    renderMenuView();
  });

  els.joinCodeInput.addEventListener('input', (e) => {
    setMenuError('');
    e.target.value = formatRoomCode(e.target.value);
  });

  els.createRoomBtn.addEventListener('click', async () => {
    const name = els.nicknameInput.value.trim();
    if (!name) {
      setMenuError(t('errNameRequired'));
      els.nicknameInput.focus();
      return;
    }
    setMenuError('');
    saveNickname(name);
    els.createRoomBtn.disabled = true;
    els.createRoomBtn.textContent = t('creatingRoomBtn');
    try {
      const data = USE_P2P
        ? await B.P2P.createRoom({
            playerName: name,
            packId: menuCreateConfig.packId,
            winTarget: menuCreateConfig.winTarget,
          })
        : await apiPost('/api/rooms', {
            playerName: name,
            packId: menuCreateConfig.packId,
            winTarget: menuCreateConfig.winTarget,
          });
      saveSession({
        roomCode: data.roomCode,
        playerId: data.playerId,
        token: data.token,
        epoch: data.epoch || 0,
      });
      state = data.state;
      appMode = 'online';
      if (!USE_P2P) connectSSE(data.roomCode, data.playerId, data.token);
      renderAll();
      showToast(t('toastRoomCreated', formatRoomCode(data.roomCode)), 4500);
    } catch (err) {
      setMenuError(mapServerError(err.code));
    } finally {
      els.createRoomBtn.disabled = false;
      els.createRoomBtn.textContent = t('createRoomBtn');
    }
  });

  els.joinRoomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = els.nicknameInput.value.trim();
    if (!name) {
      setMenuError(t('errNameRequired'));
      els.nicknameInput.focus();
      return;
    }
    const code = parseRoomCode(els.joinCodeInput.value);
    if (code.length !== 8) {
      setMenuError(t('errInvalidCode'));
      els.joinCodeInput.focus();
      return;
    }
    setMenuError('');
    saveNickname(name);
    els.joinRoomBtn.disabled = true;
    els.joinRoomBtn.textContent = t('joiningRoomBtn');
    try {
      const urlEpoch = Number(new URLSearchParams(window.location.search).get('e') || '0');
      const startEpoch = Number.isFinite(urlEpoch) && urlEpoch >= 0 ? Math.floor(urlEpoch) : 0;
      const data = USE_P2P
        ? await B.P2P.joinRoom(code, { playerName: name, startEpoch })
        : await apiPost(`/api/rooms/${code}/join`, { playerName: name });
      saveSession({
        roomCode: data.roomCode,
        playerId: data.playerId,
        token: data.token,
        epoch: data.epoch || 0,
      });
      state = data.state;
      appMode = 'online';
      if (!USE_P2P) connectSSE(data.roomCode, data.playerId, data.token);
      renderAll();
      if (data.state && data.state.isObserver) {
        showToast(t('toastJoinedObserver', formatRoomCode(data.roomCode)), 4800);
      } else {
        showToast(t('toastRoomJoined', formatRoomCode(data.roomCode)));
      }
    } catch (err) {
      setMenuError(mapServerError(err.code));
    } finally {
      els.joinRoomBtn.disabled = false;
      els.joinRoomBtn.textContent = t('joinRoomBtn');
    }
  });

  els.enterDemoBtn.addEventListener('click', () => {
    disconnectSSE();
    saveSession(null);
    drafts = {};
    endModalDismissed = false;
    state = B.createSampleMidGame();
    appMode = 'local';
    renderAll();
    scrollToBottomOfGrid();
    showToast(t('toastDemoLoaded'), 5000);
  });

  // ---------- Event Listeners: Waiting Lobby ----------
  function copyCurrentRoomCode() {
    if (!state || !state.roomCode) return;
    copyToClipboard(state.roomCode, t('copiedCodeToast', formatRoomCode(state.roomCode)));
  }

  function copyCurrentInviteLink() {
    if (!state || !state.roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', state.roomCode);
    if (USE_P2P && typeof state.epoch === 'number' && state.epoch > 0) {
      url.searchParams.set('e', String(state.epoch));
    } else {
      url.searchParams.delete('e');
    }
    copyToClipboard(url.toString(), t('copiedLinkToast'));
  }

  els.copyCodeBtn.addEventListener('click', copyCurrentRoomCode);
  els.headerRoomPill.addEventListener('click', copyCurrentRoomCode);
  els.copyLinkBtn.addEventListener('click', copyCurrentInviteLink);

  els.lobbyAddBotBtn.addEventListener('click', async () => {
    if (!session) return;
    try {
      const data = await sendOnlineAction('bots/add');
      if (data && data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {}
  });

  els.lobbyRoster.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-remove-bot]');
    if (!btn || !session) return;
    try {
      const data = await sendOnlineAction('bots/remove', { botId: btn.dataset.removeBot });
      if (data && data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {}
  });

  els.lobbyPackSelect.addEventListener('change', async (e) => {
    if (!session) return;
    try {
      const data = await sendOnlineAction('settings', { packId: e.target.value });
      if (data && data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {}
  });

  els.lobbyWinDec.addEventListener('click', async () => {
    if (!session || !state) return;
    const next = Math.max(1, Math.min(state.winTarget, state.players.length) - 1);
    try {
      const data = await sendOnlineAction('settings', { winTarget: next });
      if (data && data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {}
  });

  els.lobbyWinInc.addEventListener('click', async () => {
    if (!session || !state) return;
    const next = Math.min(state.players.length, state.winTarget + 1);
    try {
      const data = await sendOnlineAction('settings', { winTarget: next });
      if (data && data.state) {
        state = data.state;
        renderAll();
      }
    } catch (_) {}
  });

  els.lobbyStartBtn.addEventListener('click', async () => {
    if (!session) return;
    els.lobbyStartBtn.disabled = true;
    try {
      const data = await sendOnlineAction('start');
      if (data && data.state) applyIncomingOnlineState(data.state);
    } catch (_) {
      els.lobbyStartBtn.disabled = false;
    }
  });

  els.lobbyLeaveBtn.addEventListener('click', leaveCurrentMode);
  els.leaveRoomHeaderBtn.addEventListener('click', leaveCurrentMode);

  // ---------- Event Listeners: Word-Prepare Stage ----------
  els.prepareGrid.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action="prepare-vote"]');
    if (!btn || !state || state.status !== 'preparing') return;
    const targetId = btn.dataset.target;
    const voteVal = btn.dataset.vote;

    if (appMode === 'online' && session) {
      state.prepareMyVotes = state.prepareMyVotes || {};
      state.prepareMyVotes[targetId] = voteVal;
      renderPrepareView();
      try {
        const data = await sendOnlineAction('prepare/vote', {
          targetPlayerId: targetId,
          vote: voteVal,
        });
        if (data && data.state) {
          state = data.state;
          renderPrepareView();
        }
      } catch (_) {}
    } else {
      B.setPrepareVote(state, state.viewerId, targetId, voteVal);
      renderPrepareView();
    }
  });

  els.prepareFooter.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !state || state.status !== 'preparing') return;
    const action = btn.dataset.action;

    if (action === 'toggle-rules') {
      toggleRulesModal();
      return;
    }

    if (action === 'prepare-switch-pov' && appMode === 'local') {
      state.viewerId = btn.dataset.player;
      renderAll();
      showToast(t('toastSwitchedSeat', B.getPlayerName(B.getPlayer(state, state.viewerId))));
      return;
    }

    if (action === 'prepare-submit' || action === 'prepare-know-all') {
      const knowAll = action === 'prepare-know-all';
      if (appMode === 'online' && session) {
        btn.disabled = true;
        try {
          const data = await sendOnlineAction('prepare/submit', { knowAll });
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          btn.disabled = false;
        }
      } else {
        const prevRound = state.prepareRound || 1;
        B.submitPrepare(state, state.viewerId, knowAll);
        if (state.status === 'playing') {
          showToast(t('toastNewGame'));
        } else if (state.prepareRound > prevRound) {
          const sep = I18N.getLang() === 'zh' ? '、' : ' & ';
          const ids = (state.lastEvent && state.lastEvent.replacedIds) || [];
          const names = ids.map((id) => B.getPlayerName(B.getPlayer(state, id))).join(sep);
          if (names) showToast(t('toastWordsReplaced', names), 4500);
        }
        renderAll();
      }
    }
  });

  // ---------- Event Listeners: Header & Language ----------
  els.langToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lang]');
    if (!btn) return;
    const nextLang = btn.dataset.lang;
    if (nextLang === I18N.getLang()) return;
    I18N.setLang(nextLang);
    if (!setupDraft.customizedNames) {
      setupDraft.players = makeDefaultSetupPlayers();
    }
    renderAll();
  });

  els.povSelect.addEventListener('change', (e) => {
    if (appMode !== 'local' || !state) return;
    state.viewerId = e.target.value;
    renderAll();
    const viewer = B.getPlayer(state, state.viewerId);
    showToast(t('toastSwitchedSeat', B.getPlayerName(viewer)));
  });

  // Topbar Collapse / Expand (In-Game)
  els.hideTopbarBtn.addEventListener('click', () => {
    topbarCollapsed = true;
    renderTopbarAndViews();
  });
  els.showTopbarBtn.addEventListener('click', () => {
    topbarCollapsed = false;
    renderTopbarAndViews();
  });

  // Column Width Slider & Direct Column-Border Dragging
  els.colWidthRange.addEventListener('input', (e) => {
    applyColWidth(Number(e.target.value), true);
  });

  els.colWidthVal.addEventListener('dblclick', () => {
    applyColWidth(DEFAULT_COL_WIDTH, true);
  });

  els.gridHead.addEventListener('dblclick', (e) => {
    if (e.target.closest('[data-col-resize]')) {
      applyColWidth(DEFAULT_COL_WIDTH, true);
    }
  });

  els.gridHead.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-col-resize]');
    if (!handle) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = currentColWidth;
    handle.classList.add('active');
    document.body.classList.add('resizing-cols');

    function onMove(ev) {
      const delta = ev.clientX - startX;
      applyColWidth(startWidth + delta, false);
    }

    function onUp() {
      handle.classList.remove('active');
      document.body.classList.remove('resizing-cols');
      applyColWidth(currentColWidth, true);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  // ---------- Event Listeners: Gameplay (Phase 1, Phase 2, Phase 3) ----------
  async function handleUnlockPhase1() {
    if (!state) return;
    const turn = B.getCurrentTurn(state);
    const entry = turn && turn.entries[state.viewerId];
    if (entry && entry.text) {
      const draft = getDraft(state.viewerId);
      draft.mode = entry.type || 'ask';
      draft.text = B.getEntryText(entry);
    }
    if (appMode === 'online' && session) {
      try {
        const data = await sendOnlineAction('phase1/unlock');
        if (data && data.state) {
          state = data.state;
          renderAll();
        }
      } catch (_) {}
    } else {
      B.unlockPhase1(state, state.viewerId);
      renderAll();
    }
    const input = document.getElementById('phase1Input');
    if (input) input.focus();
  }

  async function handleUnlockPhase3() {
    if (!state) return;
    const turn = B.getCurrentTurn(state);
    const fu = turn && turn.entries[state.viewerId] && turn.entries[state.viewerId].followup;
    if (fu && fu.text) {
      const draft = getDraft(state.viewerId);
      draft.followupText = I18N.pickText(fu.text);
    }
    if (appMode === 'online' && session) {
      try {
        const data = await sendOnlineAction('phase3/unlock');
        if (data && data.state) {
          state = data.state;
          renderAll();
        }
      } catch (_) {}
    } else {
      B.unlockPhase3Ask(state, state.viewerId);
      renderAll();
    }
    const input = document.getElementById('phase3Input');
    if (input) input.focus();
  }

  els.gridBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !state) return;
    const action = btn.dataset.action;

    if (action === 'vote') {
      const targetId = btn.dataset.target;
      const voteVal = btn.dataset.vote;
      if (appMode === 'online' && session) {
        const turn = B.getCurrentTurn(state);
        if (turn && turn.entries[targetId]) {
          turn.entries[targetId].votes[state.viewerId] = voteVal;
          renderGridBody();
          renderActionDock();
        }
        try {
          const data = await sendOnlineAction('phase2/vote', {
            targetPlayerId: targetId,
            vote: voteVal,
          });
          if (data && data.state) {
            state = data.state;
            renderGridBody();
            renderActionDock();
          }
        } catch (_) {}
      } else {
        B.setPhase2Vote(state, state.viewerId, targetId, voteVal);
        renderGridBody();
        renderActionDock();
      }
    } else if (action === 'vote3') {
      const targetId = btn.dataset.target;
      const voteVal = btn.dataset.vote;
      if (appMode === 'online' && session) {
        const turn = B.getCurrentTurn(state);
        if (turn && turn.entries[targetId] && turn.entries[targetId].followup) {
          turn.entries[targetId].followup.votes[state.viewerId] = voteVal;
          renderGridBody();
          renderActionDock();
        }
        try {
          const data = await sendOnlineAction('phase3/vote', {
            targetPlayerId: targetId,
            vote: voteVal,
          });
          if (data && data.state) {
            state = data.state;
            renderGridBody();
            renderActionDock();
          }
        } catch (_) {}
      } else {
        B.setPhase3Vote(state, state.viewerId, targetId, voteVal);
        renderGridBody();
        renderActionDock();
      }
    } else if (action === 'unlock-phase1') {
      await handleUnlockPhase1();
    } else if (action === 'unlock-phase3') {
      await handleUnlockPhase3();
    }
  });

  els.actionDock.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !state) return;
    const action = btn.dataset.action;

    if (action === 'toggle-rules') {
      toggleRulesModal();
    } else if (action === 'set-mode') {
      const draft = getDraft(state.viewerId);
      draft.mode = btn.dataset.mode;
      renderActionDock();
      const input = document.getElementById('phase1Input');
      if (input) input.focus();
    } else if (action === 'quick-q') {
      const draft = getDraft(state.viewerId);
      draft.mode = 'ask';
      draft.text = btn.dataset.q;
      renderActionDock();
      const input = document.getElementById('phase1Input');
      if (input) input.focus();
    } else if (action === 'quick-q3') {
      const draft = getDraft(state.viewerId);
      draft.followupText = btn.dataset.q;
      renderActionDock();
      const input = document.getElementById('phase3Input');
      if (input) input.focus();
    } else if (action === 'unlock-phase1') {
      await handleUnlockPhase1();
    } else if (action === 'unlock-phase3') {
      await handleUnlockPhase3();
    } else if (action === 'skip-phase3') {
      if (appMode === 'online' && session) {
        btn.disabled = true;
        try {
          const data = await sendOnlineAction('phase3/ask', { skip: true });
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          btn.disabled = false;
        }
      } else {
        const prevTurnNum = B.getCurrentTurn(state).number;
        B.submitPhase3Ask(state, state.viewerId, '', true);
        renderAll();
        const cur = B.getCurrentTurn(state);
        if (cur.number > prevTurnNum) {
          handlePostTurnNotificationLocal(prevTurnNum);
        } else if (cur.phase === 'phase3_answer') {
          showToast(t('toastP3AnsStarted'));
          maybePrepopulateBotPhase3AnswerLocal();
        } else {
          maybeAutoRunBotsLocal();
        }
        scrollToBottomOfGrid();
      }
    } else if (action === 'switch-pov' && appMode === 'local') {
      state.viewerId = btn.dataset.player;
      renderAll();
      const viewer = B.getPlayer(state, state.viewerId);
      showToast(t('toastSwitchedSeat', B.getPlayerName(viewer)));
    } else if (action === 'run-bots' && appMode === 'local') {
      const turn = B.getCurrentTurn(state);
      const prevTurnNum = turn.number;
      if (turn.phase === 'phase1') {
        B.runBotsForPhase1(state);
        renderAll();
        if (B.getCurrentTurn(state).phase === 'phase2') {
          showToast(t('toastP2Started'));
          maybePrepopulateBotPhase2Local();
        }
      } else if (turn.phase === 'phase2') {
        B.runBotsForPhase2(state);
        handlePostPhase2Local(prevTurnNum);
        renderAll();
      } else if (turn.phase === 'phase3_ask') {
        B.runBotsForPhase3Ask(state);
        renderAll();
        if (B.getCurrentTurn(state).phase === 'phase3_answer') {
          showToast(t('toastP3AnsStarted'));
          maybePrepopulateBotPhase3AnswerLocal();
        }
      } else if (turn.phase === 'phase3_answer') {
        B.runBotsForPhase3Answer(state);
        handlePostTurnNotificationLocal(prevTurnNum);
        renderAll();
      }
      scrollToBottomOfGrid();
    } else if (action === 'submit-phase2') {
      if (appMode === 'online' && session) {
        btn.disabled = true;
        try {
          const data = await sendOnlineAction('phase2/submit');
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          btn.disabled = false;
        }
      } else {
        const turn = B.getCurrentTurn(state);
        const prevTurnNum = turn.number;
        const ok = B.submitPhase2(state, state.viewerId);
        if (ok) {
          if (turn.phase !== 'phase2') {
            handlePostPhase2Local(prevTurnNum);
            renderAll();
            scrollToBottomOfGrid();
          } else {
            renderAll();
            maybeAutoRunBotsLocal();
          }
        }
      }
    } else if (action === 'submit-phase3-answer') {
      if (appMode === 'online' && session) {
        btn.disabled = true;
        try {
          const data = await sendOnlineAction('phase3/submit');
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          btn.disabled = false;
        }
      } else {
        const turn = B.getCurrentTurn(state);
        const prevTurnNum = turn.number;
        const ok = B.submitPhase3Answer(state, state.viewerId);
        if (ok) {
          if (turn.phase === 'completed') {
            handlePostTurnNotificationLocal(prevTurnNum);
            renderAll();
            scrollToBottomOfGrid();
          } else {
            renderAll();
            maybeAutoRunBotsLocal();
          }
        }
      }
    } else if (action === 'rematch' && appMode === 'online' && session) {
      try {
        const data = await sendOnlineAction('rematch');
        if (data && data.state) applyIncomingOnlineState(data.state);
      } catch (_) {}
    } else if (action === 'show-end-modal') {
      endModalDismissed = false;
      renderEndModal();
    } else if (action === 'open-setup' && appMode === 'local') {
      openSetupModal();
    }
  });

  els.actionDock.addEventListener('input', (e) => {
    if (!state) return;
    if (e.target.id === 'phase1Input') {
      const draft = getDraft(state.viewerId);
      draft.text = e.target.value;
      const submitBtn = document.getElementById('phase1SubmitBtn');
      if (submitBtn) submitBtn.disabled = !draft.text.trim();
    } else if (e.target.id === 'phase3Input') {
      const draft = getDraft(state.viewerId);
      draft.followupText = e.target.value;
      const submitBtn = document.getElementById('phase3SubmitBtn');
      if (submitBtn) submitBtn.disabled = !draft.followupText.trim();
    }
  });

  els.actionDock.addEventListener('submit', async (e) => {
    if (!state) return;
    if (e.target.id === 'phase1Form') {
      e.preventDefault();
      const draft = getDraft(state.viewerId);
      const text = draft.text.trim();
      if (!text) return;

      if (appMode === 'online' && session) {
        const submitBtn = document.getElementById('phase1SubmitBtn');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const data = await sendOnlineAction('phase1', { type: draft.mode, text });
          draft.text = '';
          draft.mode = 'ask';
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          if (submitBtn) submitBtn.disabled = false;
        }
      } else {
        const prevPhase = B.getCurrentTurn(state).phase;
        const ok = B.submitPhase1(state, state.viewerId, draft.mode, text);
        if (ok) {
          draft.text = '';
          draft.mode = 'ask';
          renderAll();
          if (prevPhase === 'phase1' && B.getCurrentTurn(state).phase === 'phase2') {
            showToast(t('toastAllLocked'));
            maybePrepopulateBotPhase2Local();
          } else {
            maybeAutoRunBotsLocal();
          }
        }
      }
    } else if (e.target.id === 'phase3Form') {
      e.preventDefault();
      const draft = getDraft(state.viewerId);
      const text = (draft.followupText || '').trim();
      if (!text) return;

      if (appMode === 'online' && session) {
        const submitBtn = document.getElementById('phase3SubmitBtn');
        if (submitBtn) submitBtn.disabled = true;
        try {
          const data = await sendOnlineAction('phase3/ask', { text, skip: false });
          draft.followupText = '';
          if (data && data.state) applyIncomingOnlineState(data.state);
        } catch (_) {
          if (submitBtn) submitBtn.disabled = false;
        }
      } else {
        const prevTurnNum = B.getCurrentTurn(state).number;
        const ok = B.submitPhase3Ask(state, state.viewerId, text, false);
        if (ok) {
          draft.followupText = '';
          renderAll();
          const cur = B.getCurrentTurn(state);
          if (cur.number > prevTurnNum) {
            handlePostTurnNotificationLocal(prevTurnNum);
          } else if (cur.phase === 'phase3_answer') {
            showToast(t('toastP3AnsStarted'));
            maybePrepopulateBotPhase3AnswerLocal();
          } else {
            maybeAutoRunBotsLocal();
          }
          scrollToBottomOfGrid();
        }
      }
    }
  });

  // ---------- Local Demo Setup Modal Events ----------
  function openSetupModal() {
    renderSetupModal();
    els.setupModal.classList.remove('hidden');
  }

  function closeSetupModal() {
    els.setupModal.classList.add('hidden');
  }

  els.openSetupBtn.addEventListener('click', openSetupModal);
  els.brandBtn.addEventListener('click', () => {
    if (appMode === 'local') openSetupModal();
  });
  els.closeSetupBtn.addEventListener('click', closeSetupModal);
  els.cancelSetupBtn.addEventListener('click', closeSetupModal);
  els.setupModal.addEventListener('click', (e) => {
    if (e.target === els.setupModal) closeSetupModal();
  });

  els.addPlayerBtn.addEventListener('click', () => {
    if (setupDraft.players.length >= 8) return;
    const sampleNames = t('extraNames');
    const used = new Set(setupDraft.players.map((p) => p.name.toLowerCase()));
    const nextName =
      sampleNames.find((n) => !used.has(n.toLowerCase())) ||
      t('playerPlaceholder', setupDraft.players.length + 1);
    setupDraft.players.push({ name: nextName, isBot: true });
    renderSetupModal();
  });

  els.playerSetupList.addEventListener('input', (e) => {
    const idx = e.target.dataset.setupName;
    if (idx !== undefined) {
      setupDraft.players[Number(idx)].name = e.target.value;
      setupDraft.customizedNames = true;
    }
  });

  els.playerSetupList.addEventListener('click', (e) => {
    const botBtn = e.target.closest('[data-setup-bot]');
    if (botBtn) {
      const idx = Number(botBtn.dataset.setupBot);
      setupDraft.players[idx].isBot = !setupDraft.players[idx].isBot;
      renderSetupModal();
      return;
    }
    const rmBtn = e.target.closest('[data-setup-remove]');
    if (rmBtn && setupDraft.players.length > 2) {
      const idx = Number(rmBtn.dataset.setupRemove);
      setupDraft.players.splice(idx, 1);
      renderSetupModal();
    }
  });

  els.packSelect.addEventListener('change', (e) => {
    setupDraft.packId = e.target.value;
    renderSetupModal();
  });

  els.winTargetDec.addEventListener('click', () => {
    setupDraft.winTarget = Math.max(1, setupDraft.winTarget - 1);
    renderSetupModal();
  });

  els.winTargetInc.addEventListener('click', () => {
    setupDraft.winTarget = Math.min(setupDraft.players.length, setupDraft.winTarget + 1);
    renderSetupModal();
  });

  els.startGameBtn.addEventListener('click', () => {
    drafts = {};
    endModalDismissed = false;
    appMode = 'local';
    state = B.createGame({
      playersConfig: setupDraft.players.map((p, i) => ({
        id: 'p' + (i + 1),
        name: p.name.trim() || t('playerPlaceholder', i + 1),
        isBot: p.isBot,
      })),
      packId: setupDraft.packId,
      winTarget: setupDraft.winTarget,
    });
    closeSetupModal();
    renderAll();
    showToast(t('toastPrepareStarted'), 4000);
  });

  els.loadSampleBtn.addEventListener('click', () => {
    drafts = {};
    endModalDismissed = false;
    appMode = 'local';
    state = B.createSampleMidGame();
    closeSetupModal();
    renderAll();
    scrollToBottomOfGrid();
    showToast(t('toastDemoLoaded'), 5000);
  });

  // Rules Modal Events
  els.closeRulesModalBtn.addEventListener('click', () => toggleRulesModal(false));
  els.rulesModal.addEventListener('click', (e) => {
    if (e.target === els.rulesModal) toggleRulesModal(false);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.rulesModal.classList.contains('hidden')) {
      toggleRulesModal(false);
    }
  });

  // End Modal Events
  els.inspectBoardBtn.addEventListener('click', () => {
    endModalDismissed = true;
    els.endModal.classList.add('hidden');
  });
  els.playAgainBtn.addEventListener('click', async () => {
    els.endModal.classList.add('hidden');
    if (appMode === 'online' && session) {
      try {
        const data = await sendOnlineAction('rematch');
        if (data && data.state) applyIncomingOnlineState(data.state);
      } catch (_) {}
    } else {
      openSetupModal();
    }
  });

  // ---------- Bootstrap ----------
  async function init() {
    applyColWidth(loadColWidth(), false);
    els.nicknameInput.value = loadNickname();

    const params = new URLSearchParams(window.location.search);
    const inviteCode = parseRoomCode(params.get('room') || '');
    if (inviteCode.length === 8) {
      els.joinCodeInput.value = formatRoomCode(inviteCode);
    }

    const saved = loadSession();
    if (saved && saved.roomCode && saved.playerId && saved.token && (!inviteCode || inviteCode === saved.roomCode)) {
      if (USE_P2P && B.P2P) {
        appMode = 'menu';
        renderAll();
        showToast(t('joiningRoomBtn'), 5000);
        try {
          const data = await B.P2P.rejoinRoom(
            saved.roomCode,
            saved.playerId,
            saved.token,
            saved.epoch || 0
          );
          saveSession({
            roomCode: data.roomCode,
            playerId: data.playerId,
            token: data.token,
            epoch: data.epoch || 0,
          });
          state = data.state;
          appMode = 'online';
          renderAll();
          showToast(t('toastP2pRejoined', formatRoomCode(data.roomCode)), 3800);
          return;
        } catch (_) {}
        saveSession(null);
      } else if (!USE_P2P) {
        try {
          const res = await fetch(
            `/api/rooms/${encodeURIComponent(saved.roomCode)}/state?playerId=${encodeURIComponent(
              saved.playerId
            )}&token=${encodeURIComponent(saved.token)}`
          );
          if (res.ok) {
            const data = await res.json();
            session = saved;
            state = data.state;
            appMode = 'online';
            connectSSE(saved.roomCode, saved.playerId, saved.token);
            renderAll();
            return;
          }
        } catch (_) {}
        saveSession(null);
      }
    }

    appMode = 'menu';
    renderAll();
    if (inviteCode.length === 8 && !els.nicknameInput.value) {
      els.nicknameInput.focus();
    }
  }

  init();
})(window);
