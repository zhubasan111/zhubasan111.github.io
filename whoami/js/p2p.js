(function (global) {
  const B = (global.Blindspot = global.Blindspot || {});

  const MAX_PLAYERS = 8;
  const PEER_PREFIX = 'blindspot-room-';

  const BOT_PROFILES = [
    { en: 'Maya', zh: '小美' },
    { en: 'Liam', zh: '阿明' },
    { en: 'Zoe', zh: '小雨' },
    { en: 'Noah', zh: '阿杰' },
    { en: 'Chloe', zh: '小雅' },
    { en: 'Sam', zh: '大伟' },
    { en: 'Kai', zh: '小琳' },
  ];

  const ICE_SERVERS = [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.miwifi.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];

  function randHex(len) {
    const bytes = new Uint8Array(Math.ceil(len / 2));
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, len);
  }

  function generate8DigitCode() {
    if (global.crypto && global.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      global.crypto.getRandomValues(buf);
      return String(10000000 + (buf[0] % 90000000));
    }
    return String(10000000 + Math.floor(Math.random() * 90000000));
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---------- Authoritative Room Engine (runs in Host browser) ----------

  function createTurn(turnNumber, players) {
    const entries = {};
    for (const p of players) {
      entries[p.id] = {
        playerId: p.id,
        skippedSolved: p.solved,
        type: null,
        text: '',
        lockedIn: p.solved,
        votes: {},
        resolved: false,
        guessCorrect: null,
        autoMatched: false,
        followup: null,
      };
    }
    return {
      number: turnNumber,
      phase: 'phase1',
      entries,
      phase2Submitted: {},
      phase3Submitted: {},
    };
  }

  function getCurrentTurn(room) {
    if (!room.turns.length) return null;
    return room.turns[room.currentTurnIndex];
  }

  function getTargetsForPhase2(room, turn, responderId) {
    const targets = [];
    for (const p of room.players) {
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

  function runBotsPhase1(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase1') return;

    for (const p of room.players) {
      if (!p.isBot) continue;
      const entry = turn.entries[p.id];
      if (entry.skippedSolved || entry.lockedIn) continue;

      const asked = new Set();
      for (const prevT of room.turns) {
        const pe = prevT.entries[p.id];
        if (pe && pe.type === 'ask' && pe.text) {
          asked.add(B.I18N.pickText(pe.text, 'en'));
        }
      }

      const turnsTaken = room.turns.length - 1;
      const shouldGuess =
        (turnsTaken >= 3 && Math.random() < 0.35) ||
        (turnsTaken >= 5 && Math.random() < 0.7);

      if (shouldGuess) {
        let guessVal = p.wordObj.word;
        if (Math.random() > 0.55) {
          const myEn = B.getWordLabel(p.wordObj, 'en');
          const others = B.getPackWords(room.packId).filter(
            (w) => B.getWordLabel(w, 'en') !== myEn
          );
          if (others.length) {
            guessVal = others[Math.floor(Math.random() * others.length)].word;
          }
        }
        entry.type = 'guess';
        entry.text = guessVal;
        entry.lockedIn = true;
        entry.autoMatched = B.isExactGuessMatch(B.I18N.pickText(guessVal, 'en'), p.wordObj);
      } else {
        const candidates = B.BOT_QUESTIONS.filter((q) => !asked.has(q.text.en));
        const pool = candidates.length ? candidates : B.BOT_QUESTIONS;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        entry.type = 'ask';
        entry.text = pick.text;
        entry.lockedIn = true;
        entry.autoMatched = false;
      }
    }
  }

  function runBotsPhase2(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase2') return;

    for (const p of room.players) {
      if (!p.isBot) continue;
      if (turn.phase2Submitted[p.id]) continue;

      for (const t of getTargetsForPhase2(room, turn, p.id)) {
        if (t.kind === 'question') {
          const ans = B.inferBotAnswer(t.entry.text, t.player.wordObj);
          t.entry.votes[p.id] = ans;
        } else {
          const guessStr = B.I18N.pickText(t.entry.text);
          const ok = B.isExactGuessMatch(guessStr, t.player.wordObj);
          t.entry.votes[p.id] = ok ? 'correct' : 'wrong';
        }
      }
      turn.phase2Submitted[p.id] = true;
    }
  }

  function getTargetsForPhase3Answer(room, turn, responderId) {
    const targets = [];
    for (const p of room.players) {
      if (p.id === responderId) continue;
      const entry = turn.entries[p.id];
      if (!entry || !entry.followup || entry.followup.skipped || !entry.followup.lockedIn) continue;
      targets.push({ player: p, entry, followup: entry.followup });
    }
    return targets;
  }

  function qualifiesForFollowup(entry) {
    if (!entry || entry.skippedSolved || entry.type !== 'ask') return false;
    const vals = Object.values(entry.votes || {});
    if (!vals.length) return false;
    return vals.filter((v) => v === 'unsure').length * 2 >= vals.length;
  }

  function pickBotQuestion(room, player) {
    const asked = new Set();
    for (const prevT of room.turns) {
      const pe = prevT.entries[player.id];
      if (pe && pe.type === 'ask' && pe.text) asked.add(B.I18N.pickText(pe.text, 'en'));
      if (pe && pe.followup && pe.followup.text) asked.add(B.I18N.pickText(pe.followup.text, 'en'));
    }
    const candidates = B.BOT_QUESTIONS.filter((q) => !asked.has(q.text.en));
    const pool = candidates.length ? candidates : B.BOT_QUESTIONS;
    return pool[Math.floor(Math.random() * pool.length)].text;
  }

  function runBotsPhase3Ask(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase3_ask') return;
    for (const p of room.players) {
      if (!p.isBot) continue;
      const fu = turn.entries[p.id].followup;
      if (!fu || !fu.eligible || fu.lockedIn) continue;
      fu.skipped = false;
      fu.text = pickBotQuestion(room, p);
      fu.lockedIn = true;
    }
  }

  function runBotsPhase3Answer(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase3_answer') return;
    for (const p of room.players) {
      if (!p.isBot || turn.phase3Submitted[p.id]) continue;
      for (const t of getTargetsForPhase3Answer(room, turn, p.id)) {
        t.followup.votes[p.id] = B.inferBotAnswer(t.followup.text, t.player.wordObj);
      }
      turn.phase3Submitted[p.id] = true;
    }
  }

  function completeTurnAndAdvance(room, newlySolvedIds) {
    const turn = getCurrentTurn(room);
    turn.phase = 'completed';
    room.turns.push(createTurn(turn.number + 1, room.players));
    room.currentTurnIndex = room.turns.length - 1;
    room.lastEvent = {
      type: 'turn_completed',
      turnNumber: turn.number,
      newlySolvedIds: newlySolvedIds || [],
    };
    maybeAdvanceFromPhase1(room);
  }

  function maybeAdvanceFromPhase3Ask(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase3_ask') return;

    const humansPending = room.players.some(
      (p) => !p.isBot && turn.entries[p.id].followup && turn.entries[p.id].followup.eligible && !turn.entries[p.id].followup.lockedIn
    );
    if (!humansPending) runBotsPhase3Ask(room);

    const eligible = room.players.filter((p) => turn.entries[p.id].followup && turn.entries[p.id].followup.eligible);
    if (!eligible.every((p) => turn.entries[p.id].followup.lockedIn)) return;

    const active = eligible.filter((p) => !turn.entries[p.id].followup.skipped);
    if (!active.length) {
      completeTurnAndAdvance(room, []);
      return;
    }

    turn.phase = 'phase3_answer';
    turn.phase3Submitted = {};
    let anyNeeds = false;
    for (const p of room.players) {
      const targets = getTargetsForPhase3Answer(room, turn, p.id);
      if (!targets.length) {
        turn.phase3Submitted[p.id] = true;
      } else {
        anyNeeds = true;
      }
    }

    if (!anyNeeds) {
      finishPhase3Answer(room);
    } else {
      runBotsPhase3Answer(room);
      if (room.players.every((p) => turn.phase3Submitted[p.id])) {
        finishPhase3Answer(room);
      }
    }
  }

  function finishPhase3Answer(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase === 'completed') return;
    for (const p of room.players) {
      const fu = turn.entries[p.id].followup;
      if (fu) fu.resolved = true;
    }
    completeTurnAndAdvance(room, []);
  }

  function resolveTurn(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase === 'completed') return;

    const newlySolved = [];
    for (const p of room.players) {
      const entry = turn.entries[p.id];
      if (!entry || entry.skippedSolved) continue;
      entry.resolved = true;

      if (entry.type === 'guess') {
        let isCorrect = false;
        if (entry.autoMatched) {
          isCorrect = true;
        } else {
          const vals = Object.values(entry.votes);
          const cYes = vals.filter((v) => v === 'correct').length;
          const cNo = vals.filter((v) => v === 'wrong').length;
          isCorrect = cYes > 0 && cYes >= cNo;
        }
        entry.guessCorrect = isCorrect;
        if (isCorrect && !p.solved) newlySolved.push(p);
      }
    }

    if (newlySolved.length) {
      const rank = room.solvedCount + 1;
      for (const p of newlySolved) {
        p.solved = true;
        p.solvedTurn = turn.number;
        p.solveRank = rank;
        room.solvedCount += 1;
      }
    }

    if (room.solvedCount >= room.winTarget || room.solvedCount >= room.players.length) {
      turn.phase = 'completed';
      room.status = 'finished';
      room.lastEvent = {
        type: 'game_finished',
        newlySolvedIds: newlySolved.map((p) => p.id),
      };
      return;
    }

    const eligibleIds = [];
    for (const p of room.players) {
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

    if (eligibleIds.length) {
      turn.phase = 'phase3_ask';
      turn.phase3Submitted = {};
      room.lastEvent = {
        type: 'phase3_triggered',
        turnNumber: turn.number,
        eligibleIds,
        newlySolvedIds: newlySolved.map((p) => p.id),
      };
      maybeAdvanceFromPhase3Ask(room);
      return;
    }

    completeTurnAndAdvance(room, newlySolved.map((p) => p.id));
  }

  function maybeAdvanceFromPhase1(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase1') return;

    const humansPending = room.players.some(
      (p) => !p.isBot && !turn.entries[p.id].lockedIn
    );
    if (!humansPending) {
      runBotsPhase1(room);
    }

    const allLocked = room.players.every((p) => {
      const e = turn.entries[p.id];
      return e.skippedSolved || e.lockedIn;
    });
    if (!allLocked) return;

    turn.phase = 'phase2';
    turn.phase2Submitted = {};
    let anyNeeds = false;
    for (const p of room.players) {
      const targets = getTargetsForPhase2(room, turn, p.id);
      if (targets.length === 0) {
        turn.phase2Submitted[p.id] = true;
      } else {
        anyNeeds = true;
      }
    }

    if (!anyNeeds) {
      resolveTurn(room);
    } else {
      runBotsPhase2(room);
      if (room.players.every((p) => turn.phase2Submitted[p.id])) {
        resolveTurn(room);
      }
    }
  }

  function serializeRoomForPlayer(room, viewerId) {
    const playersOut = room.players.map((p) => {
      const isViewer = p.id === viewerId;
      const canSeeWord =
        room.status === 'finished' ||
        p.solved ||
        (room.status === 'playing' && !isViewer);
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        isHost: p.id === room.hostId,
        color: p.color,
        solved: p.solved,
        solvedTurn: p.solvedTurn,
        solveRank: p.solveRank,
        word: canSeeWord && p.wordObj ? p.wordObj.word : null,
        emoji: canSeeWord && p.wordObj ? p.wordObj.emoji : null,
      };
    });

    const turnsOut = room.turns.map((turn) => {
      const entriesOut = {};
      for (const [pid, entry] of Object.entries(turn.entries)) {
        const isViewerEntry = pid === viewerId;
        let followupOut = null;
        if (entry.followup) {
          const fu = entry.followup;
          if (turn.phase === 'phase3_ask') {
            followupOut = isViewerEntry
              ? {
                  eligible: fu.eligible,
                  skipped: fu.skipped,
                  text: fu.text,
                  lockedIn: fu.lockedIn,
                  votes: {},
                  answeredCount: 0,
                  resolved: false,
                }
              : {
                  eligible: fu.eligible,
                  skipped: fu.skipped,
                  text: '',
                  lockedIn: fu.lockedIn,
                  votes: {},
                  answeredCount: 0,
                  resolved: false,
                };
          } else if (turn.phase === 'phase3_answer') {
            if (isViewerEntry) {
              followupOut = {
                eligible: fu.eligible,
                skipped: fu.skipped,
                text: fu.text,
                lockedIn: fu.lockedIn,
                votes: {},
                answeredCount: Object.keys(fu.votes || {}).length,
                resolved: false,
              };
            } else {
              const myFuVote = (fu.votes || {})[viewerId];
              followupOut = {
                eligible: fu.eligible,
                skipped: fu.skipped,
                text: fu.text,
                lockedIn: fu.lockedIn,
                votes: myFuVote ? { [viewerId]: myFuVote } : {},
                answeredCount: Object.keys(fu.votes || {}).length,
                resolved: false,
              };
            }
          } else {
            followupOut = {
              eligible: fu.eligible,
              skipped: fu.skipped,
              text: fu.text,
              lockedIn: fu.lockedIn,
              votes: Object.assign({}, fu.votes),
              answeredCount: Object.keys(fu.votes || {}).length,
              resolved: true,
            };
          }
        }

        if (turn.phase === 'phase1') {
          entriesOut[pid] = isViewerEntry
            ? {
                playerId: pid,
                skippedSolved: entry.skippedSolved,
                type: entry.type,
                text: entry.text,
                lockedIn: entry.lockedIn,
                votes: {},
                answeredCount: 0,
                resolved: false,
                guessCorrect: null,
                autoMatched: false,
                followup: null,
              }
            : {
                playerId: pid,
                skippedSolved: entry.skippedSolved,
                type: null,
                text: '',
                lockedIn: entry.lockedIn,
                votes: {},
                answeredCount: 0,
                resolved: false,
                guessCorrect: null,
                autoMatched: false,
                followup: null,
              };
        } else if (turn.phase === 'phase2') {
          if (isViewerEntry) {
            entriesOut[pid] = {
              playerId: pid,
              skippedSolved: entry.skippedSolved,
              type: entry.type,
              text: entry.text,
              lockedIn: entry.lockedIn,
              votes: {},
              answeredCount: Object.keys(entry.votes).length,
              resolved: false,
              guessCorrect: null,
              autoMatched: false,
              followup: null,
            };
          } else {
            const myVote = entry.votes[viewerId];
            entriesOut[pid] = {
              playerId: pid,
              skippedSolved: entry.skippedSolved,
              type: entry.type,
              text: entry.text,
              lockedIn: entry.lockedIn,
              votes: myVote ? { [viewerId]: myVote } : {},
              answeredCount: Object.keys(entry.votes).length,
              resolved: false,
              guessCorrect: null,
              autoMatched: entry.autoMatched,
              followup: null,
            };
          }
        } else {
          // phase3_ask, phase3_answer, or completed: Phase 1 & Phase 2 are finalized
          entriesOut[pid] = {
            playerId: pid,
            skippedSolved: entry.skippedSolved,
            type: entry.type,
            text: entry.text,
            lockedIn: entry.lockedIn,
            votes: Object.assign({}, entry.votes),
            answeredCount: Object.keys(entry.votes).length,
            resolved: true,
            guessCorrect: entry.guessCorrect,
            autoMatched: entry.autoMatched,
            followup: followupOut,
          };
        }
      }
      return {
        number: turn.number,
        phase: turn.phase,
        entries: entriesOut,
        phase2Submitted: Object.assign({}, turn.phase2Submitted),
        phase3Submitted: Object.assign({}, turn.phase3Submitted || {}),
      };
    });

    return {
      mode: 'online',
      transport: 'p2p',
      roomCode: room.code,
      hostId: room.hostId,
      status: room.status,
      packId: room.packId,
      winTarget: room.winTarget,
      solvedCount: room.solvedCount,
      players: playersOut,
      turns: turnsOut,
      currentTurnIndex: room.currentTurnIndex,
      viewerId,
      lastEvent: room.lastEvent,
      version: room.version,
    };
  }

  function applyActionToRoom(room, playerId, token, action, payload) {
    const player = room.players.find((p) => p.id === playerId && p.token === token);
    if (!player) return { error: 'unauthorized' };
    const isHost = player.id === room.hostId;

    if (action === 'settings') {
      if (!isHost || room.status !== 'lobby') return { error: 'host_only' };
      if (payload.packId && (payload.packId === 'mixed' || B.WORD_PACKS[payload.packId])) {
        room.packId = payload.packId;
      }
      if (payload.winTarget !== undefined) {
        room.winTarget = Math.max(1, Math.min(Number(payload.winTarget) || 1, MAX_PLAYERS));
      }
      return { ok: true };
    }

    if (action === 'bots/add') {
      if (!isHost || room.status !== 'lobby') return { error: 'host_only' };
      if (room.players.length >= MAX_PLAYERS) return { error: 'room_full' };
      const used = new Set(room.players.map((pl) => B.I18N.pickText(pl.name, 'en')));
      let profile = BOT_PROFILES.find((b) => !used.has(b.en));
      if (!profile) {
        const idx = room.players.length + 1;
        profile = { en: `Bot ${idx}`, zh: `电脑 ${idx}` };
      }
      room.players.push({
        id: 'b_' + randHex(8),
        token: '',
        name: profile,
        isBot: true,
        color: B.PLAYER_COLORS[room.players.length % B.PLAYER_COLORS.length],
        wordObj: null,
        solved: false,
        solvedTurn: null,
        solveRank: null,
      });
      return { ok: true };
    }

    if (action === 'bots/remove') {
      if (!isHost || room.status !== 'lobby') return { error: 'host_only' };
      room.players = room.players.filter((pl) => !(pl.id === payload.botId && pl.isBot));
      room.players.forEach((pl, i) => {
        pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
      });
      return { ok: true };
    }

    if (action === 'start') {
      if (!isHost) return { error: 'host_only' };
      if (room.players.length < 2) return { error: 'need_at_least_two_players' };
      const pool = shuffle(B.getPackWords(room.packId));
      room.players.forEach((pl, i) => {
        pl.wordObj = pool[i % pool.length];
        pl.solved = false;
        pl.solvedTurn = null;
        pl.solveRank = null;
        pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
      });
      room.winTarget = Math.max(1, Math.min(room.winTarget, room.players.length));
      room.solvedCount = 0;
      room.status = 'playing';
      room.turns = [createTurn(1, room.players)];
      room.currentTurnIndex = 0;
      room.lastEvent = { type: 'game_started' };
      return { ok: true };
    }

    if (action === 'phase1') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase1') return { error: 'not_phase1' };
      const entry = turn.entries[player.id];
      if (!entry || entry.skippedSolved) return { error: 'already_solved' };
      const clean = String(payload.text || '').trim().slice(0, 140);
      if (!clean || (payload.type !== 'ask' && payload.type !== 'guess')) return { error: 'invalid_input' };
      entry.type = payload.type;
      entry.text = clean;
      entry.lockedIn = true;
      entry.autoMatched =
        payload.type === 'guess' ? B.isExactGuessMatch(clean, player.wordObj) : false;
      maybeAdvanceFromPhase1(room);
      return { ok: true };
    }

    if (action === 'phase1/unlock') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase1') return { error: 'not_phase1' };
      const entry = turn.entries[player.id];
      if (entry && !entry.skippedSolved) entry.lockedIn = false;
      return { ok: true };
    }

    if (action === 'phase2/vote') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase2') return { error: 'not_phase2' };
      if (turn.phase2Submitted[player.id]) return { error: 'already_submitted' };
      const targetId = String(payload.targetPlayerId || '');
      const vote = String(payload.vote || '');
      if (targetId === player.id || !turn.entries[targetId]) return { error: 'invalid_target' };
      if (!['yes', 'no', 'unsure', 'violation', 'correct', 'wrong'].includes(vote)) return { error: 'invalid_vote' };
      const entry = turn.entries[targetId];
      if (entry.skippedSolved) return { error: 'target_solved' };
      entry.votes[player.id] = vote;
      return { ok: true };
    }

    if (action === 'phase2/submit') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase2') return { error: 'not_phase2' };
      const targets = getTargetsForPhase2(room, turn, player.id);
      if (!targets.every((t) => Boolean(t.entry.votes[player.id]))) {
        return { error: 'incomplete_votes' };
      }
      turn.phase2Submitted[player.id] = true;
      runBotsPhase2(room);
      if (room.players.every((pl) => turn.phase2Submitted[pl.id])) {
        resolveTurn(room);
      }
      return { ok: true };
    }

    if (action === 'phase3/ask') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase3_ask') return { error: 'not_phase3_ask' };
      const entry = turn.entries[player.id];
      if (!entry || !entry.followup || !entry.followup.eligible) return { error: 'not_eligible' };
      if (payload.skip) {
        entry.followup.skipped = true;
        entry.followup.text = '';
        entry.followup.lockedIn = true;
      } else {
        const clean = String(payload.text || '').trim().slice(0, 140);
        if (!clean) return { error: 'invalid_input' };
        entry.followup.skipped = false;
        entry.followup.text = clean;
        entry.followup.lockedIn = true;
      }
      maybeAdvanceFromPhase3Ask(room);
      return { ok: true };
    }

    if (action === 'phase3/unlock') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase3_ask') return { error: 'not_phase3_ask' };
      const entry = turn.entries[player.id];
      if (entry && entry.followup && entry.followup.eligible) {
        entry.followup.lockedIn = false;
        entry.followup.skipped = false;
      }
      return { ok: true };
    }

    if (action === 'phase3/vote') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase3_answer') return { error: 'not_phase3_answer' };
      if (turn.phase3Submitted[player.id]) return { error: 'already_submitted' };
      const targetId = String(payload.targetPlayerId || '');
      const vote = String(payload.vote || '');
      if (targetId === player.id || !turn.entries[targetId]) return { error: 'invalid_target' };
      if (!['yes', 'no', 'unsure', 'violation'].includes(vote)) return { error: 'invalid_vote' };
      const fu = turn.entries[targetId].followup;
      if (!fu || fu.skipped) return { error: 'no_followup' };
      fu.votes[player.id] = vote;
      return { ok: true };
    }

    if (action === 'phase3/submit') {
      const turn = getCurrentTurn(room);
      if (room.status !== 'playing' || !turn || turn.phase !== 'phase3_answer') return { error: 'not_phase3_answer' };
      const targets = getTargetsForPhase3Answer(room, turn, player.id);
      if (!targets.every((t) => Boolean(t.followup.votes[player.id]))) {
        return { error: 'incomplete_votes' };
      }
      turn.phase3Submitted[player.id] = true;
      runBotsPhase3Answer(room);
      if (room.players.every((pl) => turn.phase3Submitted[pl.id])) {
        finishPhase3Answer(room);
      }
      return { ok: true };
    }

    if (action === 'rematch') {
      if (!isHost) return { error: 'host_only' };
      room.status = 'lobby';
      room.turns = [];
      room.currentTurnIndex = 0;
      room.solvedCount = 0;
      room.lastEvent = null;
      for (const pl of room.players) {
        pl.wordObj = null;
        pl.solved = false;
        pl.solvedTurn = null;
        pl.solveRank = null;
      }
      return { ok: true };
    }

    if (action === 'leave') {
      if (room.status === 'lobby' && !isHost) {
        room.players = room.players.filter((pl) => pl.id !== player.id);
        room.players.forEach((pl, i) => {
          pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
        });
      }
      return { ok: true };
    }

    return { error: 'unknown_action' };
  }

  // ---------- PeerJS P2P Transport Controller ----------

  let activePeer = null;
  let role = null; // 'host' | 'guest'
  let hostRoom = null;
  let hostConns = new Map(); // playerId -> DataConnection
  let guestConn = null;
  let guestSession = null; // { roomCode, playerId, token }
  let stateCallback = null;
  let disconnectCallback = null;

  function setCallbacks({ onState, onDisconnect }) {
    stateCallback = onState || null;
    disconnectCallback = onDisconnect || null;
  }

  function cleanup() {
    for (const conn of hostConns.values()) {
      try { conn.close(); } catch (_) {}
    }
    hostConns.clear();
    if (guestConn) {
      try { guestConn.close(); } catch (_) {}
      guestConn = null;
    }
    if (activePeer) {
      try { activePeer.destroy(); } catch (_) {}
      activePeer = null;
    }
    role = null;
    hostRoom = null;
    guestSession = null;
  }

  function broadcastHostRoom() {
    if (!hostRoom) return;
    hostRoom.version += 1;
    // Push personalized redacted state to every connected guest
    for (const [pid, conn] of hostConns.entries()) {
      if (conn && conn.open) {
        try {
          conn.send({
            type: 'state',
            state: serializeRoomForPlayer(hostRoom, pid),
          });
        } catch (_) {}
      }
    }
    // Notify host UI
    if (stateCallback) {
      stateCallback(serializeRoomForPlayer(hostRoom, hostRoom.hostId));
    }
  }

  function openHostPeerWithRetry(attempt = 0) {
    return new Promise((resolve, reject) => {
      if (typeof global.Peer === 'undefined') {
        const err = new Error('p2p_unavailable');
        err.code = 'p2p_unavailable';
        reject(err);
        return;
      }
      const code = generate8DigitCode();
      const peer = new global.Peer(PEER_PREFIX + code, {
        config: { iceServers: ICE_SERVERS },
      });

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { peer.destroy(); } catch (_) {}
          const err = new Error('p2p_timeout');
          err.code = 'p2p_timeout';
          reject(err);
        }
      }, 12000);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ peer, code });
      });

      peer.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { peer.destroy(); } catch (_) {}
        if (err && err.type === 'unavailable-id' && attempt < 5) {
          openHostPeerWithRetry(attempt + 1).then(resolve, reject);
        } else {
          const e = new Error('p2p_failed');
          e.code = 'p2p_failed';
          reject(e);
        }
      });
    });
  }

  async function createRoom({ playerName, packId = 'mixed', winTarget = 2 }) {
    cleanup();
    const { peer, code } = await openHostPeerWithRetry(0);

    const playerId = 'p_' + randHex(8);
    const token = randHex(24);
    const hostPlayer = {
      id: playerId,
      token,
      name: String(playerName || '').trim().slice(0, 24),
      isBot: false,
      color: B.PLAYER_COLORS[0],
      wordObj: null,
      solved: false,
      solvedTurn: null,
      solveRank: null,
    };

    hostRoom = {
      code,
      hostId: playerId,
      status: 'lobby',
      packId: packId === 'mixed' || B.WORD_PACKS[packId] ? packId : 'mixed',
      winTarget: Math.max(1, Math.min(Number(winTarget) || 2, MAX_PLAYERS)),
      solvedCount: 0,
      players: [hostPlayer],
      turns: [],
      currentTurnIndex: 0,
      lastEvent: null,
      version: 1,
    };

    activePeer = peer;
    role = 'host';

    peer.on('connection', (conn) => {
      let boundPlayerId = null;

      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object' || !hostRoom) return;

        if (msg.type === 'join') {
          const name = String(msg.playerName || '').trim().slice(0, 24);
          if (!name) {
            conn.send({ type: 'error', error: 'name_required' });
            return;
          }
          if (hostRoom.status !== 'lobby') {
            conn.send({ type: 'error', error: 'game_already_started' });
            return;
          }
          if (hostRoom.players.length >= MAX_PLAYERS) {
            conn.send({ type: 'error', error: 'room_full' });
            return;
          }

          const pid = 'p_' + randHex(8);
          const ptok = randHex(24);
          boundPlayerId = pid;
          hostConns.set(pid, conn);

          hostRoom.players.push({
            id: pid,
            token: ptok,
            name,
            isBot: false,
            color: B.PLAYER_COLORS[hostRoom.players.length % B.PLAYER_COLORS.length],
            wordObj: null,
            solved: false,
            solvedTurn: null,
            solveRank: null,
          });

          const guestState = serializeRoomForPlayer(hostRoom, pid);
          conn.send({
            type: 'joined',
            roomCode: hostRoom.code,
            playerId: pid,
            token: ptok,
            state: guestState,
          });
          broadcastHostRoom();
          return;
        }

        if (msg.type === 'action') {
          const res = applyActionToRoom(
            hostRoom,
            msg.playerId,
            msg.token,
            msg.action,
            msg.payload || {}
          );
          if (res.ok) {
            broadcastHostRoom();
          }
        }
      });

      conn.on('close', () => {
        if (!boundPlayerId || !hostRoom) return;
        hostConns.delete(boundPlayerId);
        if (hostRoom.status === 'lobby') {
          hostRoom.players = hostRoom.players.filter((pl) => pl.id !== boundPlayerId);
          hostRoom.players.forEach((pl, i) => {
            pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
          });
          broadcastHostRoom();
        }
      });
    });

    const initialState = serializeRoomForPlayer(hostRoom, playerId);
    return {
      roomCode: code,
      playerId,
      token,
      state: initialState,
    };
  }

  function joinRoom(code, { playerName }) {
    cleanup();
    return new Promise((resolve, reject) => {
      if (typeof global.Peer === 'undefined') {
        const err = new Error('p2p_unavailable');
        err.code = 'p2p_unavailable';
        reject(err);
        return;
      }

      const peer = new global.Peer({
        config: { iceServers: ICE_SERVERS },
      });
      activePeer = peer;
      role = 'guest';

      let settled = false;
      const fail = (errCode) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        const err = new Error(errCode);
        err.code = errCode;
        reject(err);
      };

      const timer = setTimeout(() => fail('room_not_found'), 12000);

      peer.on('open', () => {
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        guestConn = conn;

        conn.on('open', () => {
          conn.send({ type: 'join', playerName });
        });

        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'error' && !settled) {
            fail(msg.error || 'room_not_found');
            return;
          }
          if (msg.type === 'joined' && !settled) {
            settled = true;
            clearTimeout(timer);
            guestSession = {
              roomCode: msg.roomCode,
              playerId: msg.playerId,
              token: msg.token,
            };
            resolve({
              roomCode: msg.roomCode,
              playerId: msg.playerId,
              token: msg.token,
              state: msg.state,
            });
            return;
          }
          if (msg.type === 'state' && settled) {
            if (stateCallback) stateCallback(msg.state);
          }
        });

        conn.on('close', () => {
          if (!settled) {
            fail('room_not_found');
          } else {
            cleanup();
            if (disconnectCallback) disconnectCallback();
          }
        });

        conn.on('error', () => {
          if (!settled) fail('room_not_found');
        });
      });

      peer.on('error', (err) => {
        if (!settled) {
          if (err && err.type === 'peer-unavailable') {
            fail('room_not_found');
          } else {
            fail('p2p_failed');
          }
        }
      });
    });
  }

  async function sendAction(action, payload) {
    if (role === 'host' && hostRoom) {
      const hostPlayer = hostRoom.players.find((p) => p.id === hostRoom.hostId);
      if (!hostPlayer) return null;
      const res = applyActionToRoom(
        hostRoom,
        hostPlayer.id,
        hostPlayer.token,
        action,
        payload || {}
      );
      if (res.ok) {
        broadcastHostRoom();
      }
      return null;
    }

    if (role === 'guest' && guestConn && guestConn.open && guestSession) {
      guestConn.send({
        type: 'action',
        playerId: guestSession.playerId,
        token: guestSession.token,
        action,
        payload: payload || {},
      });
      return null;
    }
    return null;
  }

  async function leaveRoom() {
    if (role === 'guest' && guestConn && guestConn.open && guestSession) {
      try {
        guestConn.send({
          type: 'action',
          playerId: guestSession.playerId,
          token: guestSession.token,
          action: 'leave',
          payload: {},
        });
      } catch (_) {}
    }
    cleanup();
  }

  B.P2P = {
    setCallbacks,
    createRoom,
    joinRoom,
    sendAction,
    leaveRoom,
    cleanup,
    // Exported for unit testing
    _internal: {
      generate8DigitCode,
      serializeRoomForPlayer,
      applyActionToRoom,
    },
  };
})(window);
