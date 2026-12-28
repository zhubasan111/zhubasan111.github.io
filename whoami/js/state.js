(function (global) {
  const Blindspot = (global.Blindspot = global.Blindspot || {});

  const PLAYER_COLORS = [
    { bg: '#EEF2FF', border: '#C7D2FE', accent: '#4F46E5', avatar: '#4F46E5' },
    { bg: '#F0FDF4', border: '#BBF7D0', accent: '#059669', avatar: '#0D9488' },
    { bg: '#FFF7ED', border: '#FED7AA', accent: '#EA580C', avatar: '#EA580C' },
    { bg: '#FDF2F8', border: '#FBCFE8', accent: '#DB2777', avatar: '#DB2777' },
    { bg: '#EFF6FF', border: '#BFDBFE', accent: '#2563EB', avatar: '#2563EB' },
    { bg: '#FAF5FF', border: '#E9D5FF', accent: '#9333EA', avatar: '#9333EA' },
    { bg: '#FEFCE8', border: '#FEF08A', accent: '#CA8A04', avatar: '#CA8A04' },
    { bg: '#F0FDFA', border: '#99F6E4', accent: '#0F766E', avatar: '#0F766E' },
  ];

  function normalizeWord(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/^(a|an|the)\s+/i, '')
      .replace(/[\s\p{P}\p{S}]+/gu, '')
      .trim();
  }

  function getPlayerWord(player, lang) {
    if (!player) return '';
    if (player.wordObj && player.wordObj.word) {
      return Blindspot.I18N.pickText(player.wordObj.word, lang);
    }
    return Blindspot.I18N.pickText(player.word, lang);
  }

  function getPlayerName(player, lang) {
    if (!player) return '';
    return Blindspot.I18N.pickText(player.name, lang);
  }

  function getEntryText(entry, lang) {
    if (!entry) return '';
    return Blindspot.I18N.pickText(entry.text, lang);
  }

  function isExactGuessMatch(guess, targetWordOrObj) {
    const g = normalizeWord(guess);
    if (!g) return false;

    if (typeof targetWordOrObj === 'string') {
      return g === normalizeWord(targetWordOrObj);
    }

    const candidates = [];
    if (targetWordOrObj && targetWordOrObj.word) {
      if (typeof targetWordOrObj.word === 'string') {
        candidates.push(targetWordOrObj.word);
      } else {
        if (targetWordOrObj.word.en) candidates.push(targetWordOrObj.word.en);
        if (targetWordOrObj.word.zh) candidates.push(targetWordOrObj.word.zh);
      }
    }
    if (targetWordOrObj && Array.isArray(targetWordOrObj.aliases)) {
      for (const a of targetWordOrObj.aliases) candidates.push(a);
    }

    return candidates.some((c) => normalizeWord(c) === g);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createTurn(turnNumber, players) {
    const entries = {};
    for (const p of players) {
      entries[p.id] = {
        playerId: p.id,
        skippedSolved: p.solved,
        type: null, // 'ask' | 'guess'
        text: '',
        lockedIn: p.solved,
        votes: {}, // { [responderId]: 'yes' | 'no' | 'unsure' | 'violation' | 'correct' | 'wrong' }
        resolved: false,
        guessCorrect: null,
        autoMatched: false,
        followup: null, // populated if ≥50% 'unsure' after Phase 2
      };
    }
    return {
      number: turnNumber,
      phase: 'phase1', // 'phase1' | 'phase2' | 'phase3_ask' | 'phase3_answer' | 'completed'
      entries,
      phase2Submitted: {},
      phase3Submitted: {},
    };
  }

  function drawFreshWordLocal(state, excludeEnSet) {
    const pool = Blindspot.getPackWords(state.packIds || state.packId);
    if (!state.usedWords) state.usedWords = new Set();
    let candidates = pool.filter(
      (w) => !excludeEnSet.has(w.word.en) && !state.usedWords.has(w.word.en)
    );
    if (!candidates.length) {
      state.usedWords.clear();
      for (const e of excludeEnSet) state.usedWords.add(e);
      candidates = pool.filter((w) => !excludeEnSet.has(w.word.en));
    }
    if (!candidates.length) candidates = pool.slice();
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.usedWords.add(pick.word.en);
    return pick;
  }

  function getTargetsForPrepare(state, responderId) {
    return state.players.filter((p) => p.id !== responderId && !p.wordConfirmed);
  }

  function setPrepareVote(state, responderId, targetPlayerId, vote) {
    if (state.status !== 'preparing') return false;
    if (responderId === targetPlayerId) return false;
    const target = getPlayer(state, targetPlayerId);
    if (!target || target.wordConfirmed) return false;
    if (!state.prepareVotes[targetPlayerId]) state.prepareVotes[targetPlayerId] = {};
    state.prepareVotes[targetPlayerId][responderId] = vote;
    return true;
  }

  function submitPrepare(state, responderId, knowAll = false) {
    if (state.status !== 'preparing') return false;
    const targets = getTargetsForPrepare(state, responderId);
    if (knowAll) {
      for (const t of targets) {
        if (!state.prepareVotes[t.id]) state.prepareVotes[t.id] = {};
        state.prepareVotes[t.id][responderId] = 'know';
      }
    } else if (!targets.every((t) => Boolean((state.prepareVotes[t.id] || {})[responderId]))) {
      return false;
    }
    state.prepareSubmitted[responderId] = true;
    runBotsForPrepare(state);
    if (state.players.every((pl) => state.prepareSubmitted[pl.id])) {
      finishPrepareRoundLocal(state);
    }
    return true;
  }

  function runBotsForPrepare(state) {
    if (state.status !== 'preparing') return 0;
    let count = 0;
    for (const p of state.players) {
      if (!p.isBot || state.prepareSubmitted[p.id]) continue;
      for (const t of getTargetsForPrepare(state, p.id)) {
        if (!state.prepareVotes[t.id]) state.prepareVotes[t.id] = {};
        state.prepareVotes[t.id][p.id] = 'know';
      }
      state.prepareSubmitted[p.id] = true;
      count++;
    }
    return count;
  }

  function finishPrepareRoundLocal(state) {
    const replacedIds = [];
    for (const p of state.players) {
      if (p.wordConfirmed) continue;
      const votes = state.prepareVotes[p.id] || {};
      if (Object.values(votes).some((v) => v === 'unknown')) {
        replacedIds.push(p.id);
      } else {
        p.wordConfirmed = true;
        p.justReplaced = false;
      }
    }
    if (replacedIds.length) {
      const replacedSet = new Set(replacedIds);
      const currentEn = new Set();
      for (const pl of state.players) {
        if (pl.wordObj && !replacedSet.has(pl.id)) currentEn.add(pl.wordObj.word.en);
      }
      for (const pl of state.players) {
        if (replacedSet.has(pl.id)) {
          const nw = drawFreshWordLocal(state, currentEn);
          pl.wordObj = nw;
          pl.word = nw.word;
          pl.emoji = nw.emoji || '✨';
          currentEn.add(nw.word.en);
          pl.wordConfirmed = false;
          pl.justReplaced = true;
          state.prepareVotes[pl.id] = {};
        } else {
          pl.justReplaced = false;
        }
      }
      state.prepareRound += 1;
      state.prepareSubmitted = {};
      for (const pl of state.players) {
        if (getTargetsForPrepare(state, pl.id).length === 0) {
          state.prepareSubmitted[pl.id] = true;
        }
      }
      runBotsForPrepare(state);
      state.lastEvent = { type: 'words_replaced', replacedIds, round: state.prepareRound };
      if (state.players.every((pl) => state.prepareSubmitted[pl.id])) {
        finishPrepareRoundLocal(state);
      }
    } else {
      for (const pl of state.players) pl.justReplaced = false;
      state.status = 'playing';
      state.turns = [createTurn(1, state.players)];
      state.currentTurnIndex = 0;
      state.lastEvent = { type: 'game_started' };
    }
  }

  function createGame(config) {
    const {
      playersConfig,
      packId = 'mixed',
      packIds = null,
      winTarget = 2,
      customWords = null,
    } = config;

    const resolvedPackIds = Blindspot.normalizePackIds(packIds || packId, false);
    const pool = shuffle(Blindspot.getPackWords(resolvedPackIds));
    const usedWords = new Set();

    const players = playersConfig.map((pc, idx) => {
      let wordObj;
      if (customWords && customWords[idx] && customWords[idx].trim()) {
        const w = customWords[idx].trim();
        wordObj = { word: w, aliases: [w], emoji: '✨', traits: {} };
      } else {
        wordObj = pool[idx % pool.length];
        if (wordObj && wordObj.word && wordObj.word.en) usedWords.add(wordObj.word.en);
      }
      const palette = PLAYER_COLORS[idx % PLAYER_COLORS.length];
      return {
        id: pc.id || 'p' + (idx + 1),
        name: typeof pc.name === 'string' ? pc.name.trim() : pc.name,
        isBot: Boolean(pc.isBot),
        color: palette,
        word: wordObj.word,
        emoji: wordObj.emoji || '✨',
        wordObj,
        solved: false,
        solvedTurn: null,
        solveRank: null,
        wordConfirmed: false,
        justReplaced: false,
        notes: '',
      };
    });

    const clampedWinTarget = Math.max(1, Math.min(winTarget, players.length));

    const st = {
      status: 'preparing', // 'preparing' | 'playing' | 'finished'
      packId: resolvedPackIds.length === 1 ? resolvedPackIds[0] : 'mixed',
      packIds: resolvedPackIds,
      winTarget: clampedWinTarget,
      solvedCount: 0,
      players,
      turns: [],
      currentTurnIndex: 0,
      usedWords,
      prepareRound: 1,
      prepareVotes: Object.fromEntries(players.map((p) => [p.id, {}])),
      prepareSubmitted: {},
      viewerId: players[0].id,
      lastEvent: { type: 'prepare_started' },
    };

    runBotsForPrepare(st);
    return st;
  }

  function getCurrentTurn(state) {
    return state.turns[state.currentTurnIndex];
  }

  function getPlayer(state, playerId) {
    return state.players.find((p) => p.id === playerId);
  }

  function getTargetsForPhase2(state, turn, responderId) {
    const targets = [];
    for (const p of state.players) {
      if (p.id === responderId) continue;
      const entry = turn.entries[p.id];
      if (!entry || entry.skippedSolved) continue;
      if (entry.type === 'ask') {
        targets.push({ player: p, entry, kind: 'question' });
      } else if (entry.type === 'guess' && !entry.autoMatched) {
        targets.push({ player: p, entry, kind: 'guess' });
      }
    }
    return targets;
  }

  function getTargetsForPhase3Answer(state, turn, responderId) {
    const targets = [];
    for (const p of state.players) {
      if (p.id === responderId) continue;
      const entry = turn.entries[p.id];
      if (!entry || !entry.followup || entry.followup.skipped || !entry.followup.lockedIn) continue;
      targets.push({ player: p, entry, followup: entry.followup });
    }
    return targets;
  }

  function getPhase3EligiblePlayers(state, turn) {
    return state.players.filter((p) => {
      const e = turn.entries[p.id];
      return Boolean(e && e.followup && e.followup.eligible);
    });
  }

  function qualifiesForFollowup(entry) {
    if (!entry || entry.skippedSolved || entry.type !== 'ask') return false;
    const vals = Object.values(entry.votes || {});
    if (vals.length === 0) return false;
    const unsureCount = vals.filter((v) => v === 'unsure').length;
    return unsureCount * 2 >= vals.length;
  }

  function submitPhase1(state, playerId, type, text) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase1') return false;
    const entry = turn.entries[playerId];
    if (!entry || entry.skippedSolved) return false;

    const clean = typeof text === 'string' ? text.trim() : text;
    if (!clean || (typeof clean === 'string' && !clean.length)) return false;

    entry.type = type;
    entry.text = clean;
    entry.lockedIn = true;

    const player = getPlayer(state, playerId);
    if (type === 'guess') {
      const guessStr = Blindspot.I18N.pickText(clean);
      entry.autoMatched = isExactGuessMatch(guessStr, player.wordObj || player.word);
    } else {
      entry.autoMatched = false;
    }

    maybeAdvanceFromPhase1(state);
    return true;
  }

  function unlockPhase1(state, playerId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase1') return false;
    const entry = turn.entries[playerId];
    if (!entry || entry.skippedSolved) return false;
    entry.lockedIn = false;
    return true;
  }

  function allPhase1Locked(state, turn) {
    return state.players.every((p) => {
      const e = turn.entries[p.id];
      return e.skippedSolved || e.lockedIn;
    });
  }

  function maybeAdvanceFromPhase1(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase1') return false;
    if (!allPhase1Locked(state, turn)) return false;

    turn.phase = 'phase2';
    turn.phase2Submitted = {};

    let anyNeedsResponse = false;
    for (const p of state.players) {
      const targets = getTargetsForPhase2(state, turn, p.id);
      if (targets.length === 0) {
        turn.phase2Submitted[p.id] = true;
      } else {
        anyNeedsResponse = true;
      }
    }

    if (!anyNeedsResponse) {
      finishPhase2(state);
    }
    return true;
  }

  function setPhase2Vote(state, responderId, targetPlayerId, vote) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase2') return false;
    if (responderId === targetPlayerId) return false;
    const entry = turn.entries[targetPlayerId];
    if (!entry || entry.skippedSolved) return false;
    entry.votes[responderId] = vote;
    return true;
  }

  function canSubmitPhase2(state, responderId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase2') return false;
    const targets = getTargetsForPhase2(state, turn, responderId);
    return targets.every((t) => Boolean(t.entry.votes[responderId]));
  }

  function submitPhase2(state, responderId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase2') return false;
    if (!canSubmitPhase2(state, responderId)) return false;
    turn.phase2Submitted[responderId] = true;

    const allSubmitted = state.players.every((p) => turn.phase2Submitted[p.id]);
    if (allSubmitted) {
      finishPhase2(state);
    }
    return true;
  }

  function finishPhase2(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase === 'completed') return;

    const newlySolved = [];

    for (const p of state.players) {
      const entry = turn.entries[p.id];
      if (!entry || entry.skippedSolved) continue;
      entry.resolved = true;

      if (entry.type === 'guess') {
        let isCorrect = false;
        if (entry.autoMatched) {
          isCorrect = true;
        } else {
          const vals = Object.values(entry.votes);
          const correctCount = vals.filter((v) => v === 'correct').length;
          const wrongCount = vals.filter((v) => v === 'wrong').length;
          isCorrect = correctCount > 0 && correctCount >= wrongCount;
        }
        entry.guessCorrect = isCorrect;
        if (isCorrect && !p.solved) {
          newlySolved.push(p);
        }
      }
    }

    if (newlySolved.length > 0) {
      const rankForThisTurn = state.solvedCount + 1;
      for (const p of newlySolved) {
        p.solved = true;
        p.solvedTurn = turn.number;
        p.solveRank = rankForThisTurn;
        state.solvedCount += 1;
      }
    }

    // Check game end condition before Phase 3
    if (state.solvedCount >= state.winTarget || state.solvedCount >= state.players.length) {
      turn.phase = 'completed';
      state.status = 'finished';
      state.lastEvent = {
        type: 'game_finished',
        newlySolvedIds: newlySolved.map((p) => p.id),
      };
      return;
    }

    // Check Phase 3 eligibility: ≥50% 'unsure' on Phase 1 question
    const eligibleIds = [];
    for (const p of state.players) {
      const entry = turn.entries[p.id];
      if (qualifiesForFollowup(entry)) {
        entry.followup = {
          eligible: true,
          skipped: false,
          text: '',
          lockedIn: false,
          votes: {},
          resolved: false,
        };
        eligibleIds.push(p.id);
      }
    }

    if (eligibleIds.length > 0) {
      turn.phase = 'phase3_ask';
      turn.phase3Submitted = {};
      state.lastEvent = {
        type: 'phase3_triggered',
        turnNumber: turn.number,
        eligibleIds,
        newlySolvedIds: newlySolved.map((p) => p.id),
      };
      return;
    }

    completeTurnAndAdvance(state, newlySolved.map((p) => p.id));
  }

  function submitPhase3Ask(state, playerId, text, skip = false) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_ask') return false;
    const entry = turn.entries[playerId];
    if (!entry || !entry.followup || !entry.followup.eligible) return false;

    if (skip) {
      entry.followup.skipped = true;
      entry.followup.text = '';
      entry.followup.lockedIn = true;
    } else {
      const clean = typeof text === 'string' ? text.trim() : text;
      if (!clean || (typeof clean === 'string' && !clean.length)) return false;
      entry.followup.skipped = false;
      entry.followup.text = clean;
      entry.followup.lockedIn = true;
    }

    maybeAdvanceFromPhase3Ask(state);
    return true;
  }

  function unlockPhase3Ask(state, playerId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_ask') return false;
    const entry = turn.entries[playerId];
    if (!entry || !entry.followup || !entry.followup.eligible) return false;
    entry.followup.lockedIn = false;
    entry.followup.skipped = false;
    return true;
  }

  function maybeAdvanceFromPhase3Ask(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_ask') return false;
    const eligible = getPhase3EligiblePlayers(state, turn);
    const allLocked = eligible.every((p) => turn.entries[p.id].followup.lockedIn);
    if (!allLocked) return false;

    const activeFollowups = eligible.filter((p) => !turn.entries[p.id].followup.skipped);
    if (activeFollowups.length === 0) {
      completeTurnAndAdvance(state, []);
      return true;
    }

    turn.phase = 'phase3_answer';
    turn.phase3Submitted = {};
    let anyNeeds = false;
    for (const p of state.players) {
      const targets = getTargetsForPhase3Answer(state, turn, p.id);
      if (targets.length === 0) {
        turn.phase3Submitted[p.id] = true;
      } else {
        anyNeeds = true;
      }
    }
    if (!anyNeeds) {
      finishPhase3Answer(state);
    }
    return true;
  }

  function setPhase3Vote(state, responderId, targetPlayerId, vote) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_answer') return false;
    if (responderId === targetPlayerId) return false;
    const entry = turn.entries[targetPlayerId];
    if (!entry || !entry.followup || entry.followup.skipped) return false;
    entry.followup.votes[responderId] = vote;
    return true;
  }

  function canSubmitPhase3Answer(state, responderId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_answer') return false;
    const targets = getTargetsForPhase3Answer(state, turn, responderId);
    return targets.every((t) => Boolean(t.followup.votes[responderId]));
  }

  function submitPhase3Answer(state, responderId) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_answer') return false;
    if (!canSubmitPhase3Answer(state, responderId)) return false;
    turn.phase3Submitted[responderId] = true;

    if (state.players.every((p) => turn.phase3Submitted[p.id])) {
      finishPhase3Answer(state);
    }
    return true;
  }

  function finishPhase3Answer(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase === 'completed') return;
    for (const p of state.players) {
      const e = turn.entries[p.id];
      if (e && e.followup) e.followup.resolved = true;
    }
    completeTurnAndAdvance(state, []);
  }

  function completeTurnAndAdvance(state, newlySolvedIds) {
    const turn = getCurrentTurn(state);
    turn.phase = 'completed';
    const nextTurn = createTurn(turn.number + 1, state.players);
    state.turns.push(nextTurn);
    state.currentTurnIndex = state.turns.length - 1;
    state.lastEvent = {
      type: 'turn_completed',
      turnNumber: turn.number,
      newlySolvedIds: newlySolvedIds || [],
    };
  }

  function pickBotQuestion(state, player) {
    const askedSet = new Set();
    for (const t of state.turns) {
      const prev = t.entries[player.id];
      if (prev && prev.type === 'ask' && prev.text) {
        askedSet.add(Blindspot.I18N.pickText(prev.text, 'en'));
      }
      if (prev && prev.followup && prev.followup.text) {
        askedSet.add(Blindspot.I18N.pickText(prev.followup.text, 'en'));
      }
    }
    const candidates = Blindspot.BOT_QUESTIONS.filter((q) => !askedSet.has(q.text.en));
    const pool = candidates.length > 0 ? candidates : Blindspot.BOT_QUESTIONS;
    return pool[Math.floor(Math.random() * pool.length)].text;
  }

  function runBotsForPhase1(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase1') return 0;
    let count = 0;

    for (const p of state.players) {
      if (!p.isBot) continue;
      const entry = turn.entries[p.id];
      if (entry.skippedSolved || entry.lockedIn) continue;

      const botTurnsTaken = state.turns.length - 1;
      const shouldGuess =
        (botTurnsTaken >= 3 && Math.random() < 0.35) ||
        (botTurnsTaken >= 5 && Math.random() < 0.7);

      if (shouldGuess) {
        let guessVal = p.wordObj ? p.wordObj.word : p.word;
        if (Math.random() > 0.55) {
          const myEn = getPlayerWord(p, 'en');
          const allWords = Blindspot.getPackWords(state.packIds || state.packId).filter(
            (w) => Blindspot.getWordLabel(w, 'en') !== myEn
          );
          const pick = allWords[Math.floor(Math.random() * allWords.length)];
          guessVal = pick ? pick.word : guessVal;
        }
        submitPhase1(state, p.id, 'guess', guessVal);
      } else {
        submitPhase1(state, p.id, 'ask', pickBotQuestion(state, p));
      }
      count++;
      if (getCurrentTurn(state).phase !== 'phase1') break;
    }
    return count;
  }

  function runBotsForPhase2(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase2') return 0;
    let count = 0;

    for (const p of state.players) {
      if (!p.isBot) continue;
      if (turn.phase2Submitted[p.id]) continue;

      const targets = getTargetsForPhase2(state, turn, p.id);
      for (const t of targets) {
        if (t.kind === 'question') {
          const ans = Blindspot.inferBotAnswer(t.entry.text, t.player.wordObj);
          setPhase2Vote(state, p.id, t.player.id, ans);
        } else {
          const guessStr = getEntryText(t.entry);
          const close = isExactGuessMatch(guessStr, t.player.wordObj || t.player.word);
          setPhase2Vote(state, p.id, t.player.id, close ? 'correct' : 'wrong');
        }
      }
      submitPhase2(state, p.id);
      count++;
      if (turn.phase !== 'phase2') break;
    }
    return count;
  }

  function runBotsForPhase3Ask(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_ask') return 0;
    let count = 0;

    for (const p of getPhase3EligiblePlayers(state, turn)) {
      if (!p.isBot) continue;
      const fu = turn.entries[p.id].followup;
      if (fu.lockedIn) continue;
      submitPhase3Ask(state, p.id, pickBotQuestion(state, p), false);
      count++;
      if (turn.phase !== 'phase3_ask') break;
    }
    return count;
  }

  function runBotsForPhase3Answer(state) {
    const turn = getCurrentTurn(state);
    if (!turn || turn.phase !== 'phase3_answer') return 0;
    let count = 0;

    for (const p of state.players) {
      if (!p.isBot) continue;
      if (turn.phase3Submitted[p.id]) continue;

      const targets = getTargetsForPhase3Answer(state, turn, p.id);
      for (const t of targets) {
        const ans = Blindspot.inferBotAnswer(t.followup.text, t.player.wordObj);
        setPhase3Vote(state, p.id, t.player.id, ans);
      }
      submitPhase3Answer(state, p.id);
      count++;
      if (turn.phase !== 'phase3_answer') break;
    }
    return count;
  }

  function createSampleMidGame() {
    const commonWords = Blindspot.WORD_PACKS.common.words;
    const words = [
      commonWords.find((w) => w.word.en === 'Penguin') || commonWords[0],
      commonWords.find((w) => w.word.en === 'Umbrella') || commonWords[1],
      commonWords.find((w) => w.word.en === 'Croissant') || commonWords[2],
      commonWords.find((w) => w.word.en === 'Eiffel Tower') || commonWords[3],
    ];
    const lang = Blindspot.I18N.getLang();
    const players = [
      {
        id: 'p1',
        name: { en: 'You', zh: '你' },
        isBot: false,
        color: PLAYER_COLORS[0],
        word: words[0].word,
        emoji: words[0].emoji,
        wordObj: words[0],
        solved: false,
        solvedTurn: null,
        solveRank: null,
        notes:
          lang === 'zh'
            ? '活的生物、不会飞、生活在冰雪地区…'
            : 'Alive, animal, swims, cannot fly, cold climate...',
      },
      {
        id: 'p2',
        name: { en: 'Maya', zh: '小美' },
        isBot: true,
        color: PLAYER_COLORS[1],
        word: words[1].word,
        emoji: words[1].emoji,
        wordObj: words[1],
        solved: true,
        solvedTurn: 2,
        solveRank: 1,
        notes: '',
      },
      {
        id: 'p3',
        name: { en: 'Liam', zh: '阿明' },
        isBot: true,
        color: PLAYER_COLORS[2],
        word: words[2].word,
        emoji: words[2].emoji,
        wordObj: words[2],
        solved: false,
        solvedTurn: null,
        solveRank: null,
        notes: '',
      },
      {
        id: 'p4',
        name: { en: 'Zoe', zh: '小雨' },
        isBot: true,
        color: PLAYER_COLORS[3],
        word: words[3].word,
        emoji: words[3].emoji,
        wordObj: words[3],
        solved: false,
        solvedTurn: null,
        solveRank: null,
        notes: '',
      },
    ];

    const turn1 = {
      number: 1,
      phase: 'completed',
      phase2Submitted: { p1: true, p2: true, p3: true, p4: true },
      phase3Submitted: {},
      entries: {
        p1: {
          playerId: 'p1', skippedSolved: false, type: 'ask',
          text: { en: 'Is it a living creature?', zh: '它是活的生物吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p2: 'yes', p3: 'yes', p4: 'yes' },
        },
        p2: {
          playerId: 'p2', skippedSolved: false, type: 'ask',
          text: { en: 'Do people carry it in the rain?', zh: '人们下雨时会带着它吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p1: 'yes', p3: 'yes', p4: 'yes' },
        },
        p3: {
          playerId: 'p3', skippedSolved: false, type: 'ask',
          text: { en: 'Is it something you can eat?', zh: '它是可以吃的食物吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p1: 'yes', p2: 'yes', p4: 'yes' },
        },
        p4: {
          playerId: 'p4', skippedSolved: false, type: 'ask',
          text: { en: 'Is it smaller than a house?', zh: '它比一栋房子小吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p1: 'no', p2: 'no', p3: 'no' },
        },
      },
    };

    const turn2 = {
      number: 2,
      phase: 'completed',
      phase2Submitted: { p1: true, p2: true, p3: true, p4: true },
      phase3Submitted: {},
      entries: {
        p1: {
          playerId: 'p1', skippedSolved: false, type: 'ask',
          text: { en: 'Can it fly in the sky?', zh: '它能在天空中飞吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p2: 'no', p3: 'no', p4: 'no' },
        },
        p2: {
          playerId: 'p2', skippedSolved: false, type: 'guess',
          text: { en: 'Umbrella', zh: '雨伞' },
          lockedIn: true, resolved: true, guessCorrect: true, autoMatched: true, followup: null,
          votes: {},
        },
        p3: {
          playerId: 'p3', skippedSolved: false, type: 'guess',
          text: { en: 'Baguette', zh: '法棍面包' },
          lockedIn: true, resolved: true, guessCorrect: false, autoMatched: false, followup: null,
          votes: { p1: 'wrong', p2: 'wrong', p4: 'wrong' },
        },
        p4: {
          playerId: 'p4', skippedSolved: false, type: 'ask',
          text: { en: 'Is it a famous landmark in Europe?', zh: '它是欧洲著名的地标吗？' },
          lockedIn: true, resolved: true, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p1: 'yes', p2: 'yes', p3: 'unsure' },
        },
      },
    };

    const turn3 = {
      number: 3,
      phase: 'phase2',
      phase2Submitted: { p2: true, p3: true, p4: true },
      phase3Submitted: {},
      entries: {
        p1: {
          playerId: 'p1', skippedSolved: false, type: 'ask',
          text: { en: 'Does it live in icy places?', zh: '它生活在冰雪覆盖的地方吗？' },
          lockedIn: true, resolved: false, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p2: 'yes', p3: 'yes', p4: 'yes' },
        },
        p2: {
          playerId: 'p2', skippedSolved: true, type: null,
          text: '', lockedIn: true, resolved: false, guessCorrect: null, autoMatched: false, followup: null,
          votes: {},
        },
        p3: {
          playerId: 'p3', skippedSolved: false, type: 'ask',
          text: { en: 'Is it flaky and usually eaten at breakfast?', zh: '它口感酥脆，常当早餐吃吗？' },
          lockedIn: true, resolved: false, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p2: 'yes', p4: 'yes' },
        },
        p4: {
          playerId: 'p4', skippedSolved: false, type: 'ask',
          text: { en: 'Is it made mostly of stone?', zh: '它主要是用石头建造的吗？' },
          lockedIn: true, resolved: false, guessCorrect: null, autoMatched: false, followup: null,
          votes: { p2: 'no', p3: 'unsure' },
        },
      },
    };

    return {
      status: 'playing',
      packId: 'common',
      packIds: Blindspot.DEFAULT_PACK_IDS.slice(),
      winTarget: 2,
      solvedCount: 1,
      players,
      turns: [turn1, turn2, turn3],
      currentTurnIndex: 2,
      viewerId: 'p1',
      lastEvent: null,
    };
  }

  Blindspot.PLAYER_COLORS = PLAYER_COLORS;
  Blindspot.normalizeWord = normalizeWord;
  Blindspot.getPlayerWord = getPlayerWord;
  Blindspot.getPlayerName = getPlayerName;
  Blindspot.getEntryText = getEntryText;
  Blindspot.isExactGuessMatch = isExactGuessMatch;
  Blindspot.createGame = createGame;
  Blindspot.createSampleMidGame = createSampleMidGame;
  Blindspot.getCurrentTurn = getCurrentTurn;
  Blindspot.getPlayer = getPlayer;
  Blindspot.getTargetsForPhase2 = getTargetsForPhase2;
  Blindspot.getTargetsForPhase3Answer = getTargetsForPhase3Answer;
  Blindspot.getPhase3EligiblePlayers = getPhase3EligiblePlayers;
  Blindspot.getTargetsForPrepare = getTargetsForPrepare;
  Blindspot.setPrepareVote = setPrepareVote;
  Blindspot.submitPrepare = submitPrepare;
  Blindspot.runBotsForPrepare = runBotsForPrepare;
  Blindspot.submitPhase1 = submitPhase1;
  Blindspot.unlockPhase1 = unlockPhase1;
  Blindspot.allPhase1Locked = allPhase1Locked;
  Blindspot.setPhase2Vote = setPhase2Vote;
  Blindspot.canSubmitPhase2 = canSubmitPhase2;
  Blindspot.submitPhase2 = submitPhase2;
  Blindspot.submitPhase3Ask = submitPhase3Ask;
  Blindspot.unlockPhase3Ask = unlockPhase3Ask;
  Blindspot.setPhase3Vote = setPhase3Vote;
  Blindspot.canSubmitPhase3Answer = canSubmitPhase3Answer;
  Blindspot.submitPhase3Answer = submitPhase3Answer;
  Blindspot.runBotsForPhase1 = runBotsForPhase1;
  Blindspot.runBotsForPhase2 = runBotsForPhase2;
  Blindspot.runBotsForPhase3Ask = runBotsForPhase3Ask;
  Blindspot.runBotsForPhase3Answer = runBotsForPhase3Answer;
})(window);
