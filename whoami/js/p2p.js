(function (global) {
  const B = (global.Blindspot = global.Blindspot || {});

  const MAX_PLAYERS = 8;
  const MAX_OBSERVERS = 16;
  const PEER_PREFIX = 'blindspot-room-';
  const HEARTBEAT_INTERVAL_MS = 4000;
  const HEARTBEAT_TIMEOUT_MS = 11500;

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

  function peerIdForEpoch(code, epoch) {
    return epoch && epoch > 0 ? `${PEER_PREFIX}${code}-e${epoch}` : `${PEER_PREFIX}${code}`;
  }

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

  function runBotsPhase1(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase1') return;
    for (const p of room.players) {
      if (!p.isBot) continue;
      const entry = turn.entries[p.id];
      if (entry.skippedSolved || entry.lockedIn) continue;

      const turnsTaken = room.turns.length - 1;
      const shouldGuess =
        (turnsTaken >= 3 && Math.random() < 0.35) ||
        (turnsTaken >= 5 && Math.random() < 0.7);

      if (shouldGuess) {
        let guessVal = p.wordObj.word;
        if (Math.random() > 0.55) {
          const myEn = B.getWordLabel(p.wordObj, 'en');
          const others = B.getPackWords(room.packIds || room.packId).filter(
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
        entry.type = 'ask';
        entry.text = pickBotQuestion(room, p);
        entry.lockedIn = true;
        entry.autoMatched = false;
      }
    }
  }

  function runBotsPhase2(room) {
    const turn = getCurrentTurn(room);
    if (!turn || turn.phase !== 'phase2') return;
    for (const p of room.players) {
      if (!p.isBot || turn.phase2Submitted[p.id]) continue;
      for (const t of getTargetsForPhase2(room, turn, p.id)) {
        if (t.kind === 'question') {
          t.entry.votes[p.id] = B.inferBotAnswer(t.entry.text, t.player.wordObj);
        } else {
          const guessStr = B.I18N.pickText(t.entry.text);
          const ok = B.isExactGuessMatch(guessStr, t.player.wordObj);
          t.entry.votes[p.id] = ok ? 'correct' : 'wrong';
        }
      }
      turn.phase2Submitted[p.id] = true;
    }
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
    if (!humansPending) runBotsPhase1(room);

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

  // ---------- Word-Prepare Engine ----------

  function drawFreshWord(room, excludeEnSet) {
    const pool = B.getPackWords(room.packIds || room.packId);
    if (!room.usedWords) room.usedWords = new Set();
    let candidates = pool.filter(
      (w) => !excludeEnSet.has(w.word.en) && !room.usedWords.has(w.word.en)
    );
    if (!candidates.length) {
      room.usedWords.clear();
      for (const e of excludeEnSet) room.usedWords.add(e);
      candidates = pool.filter((w) => !excludeEnSet.has(w.word.en));
    }
    if (!candidates.length) candidates = pool.slice();
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    room.usedWords.add(pick.word.en);
    return pick;
  }

  function getTargetsForPrepare(room, responderId) {
    return room.players.filter((p) => p.id !== responderId && !p.wordConfirmed);
  }

  function runBotsPrepare(room) {
    if (room.status !== 'preparing') return;
    for (const p of room.players) {
      if (!p.isBot || room.prepareSubmitted[p.id]) continue;
      for (const t of getTargetsForPrepare(room, p.id)) {
        if (!room.prepareVotes[t.id]) room.prepareVotes[t.id] = {};
        room.prepareVotes[t.id][p.id] = 'know';
      }
      room.prepareSubmitted[p.id] = true;
    }
  }

  function startPrepareRound(room, replacedIds) {
    room.prepareSubmitted = {};
    for (const p of room.players) {
      if (getTargetsForPrepare(room, p.id).length === 0) {
        room.prepareSubmitted[p.id] = true;
      }
    }
    runBotsPrepare(room);
    if (replacedIds.length) {
      room.lastEvent = {
        type: 'words_replaced',
        replacedIds,
        round: room.prepareRound,
      };
    } else {
      room.lastEvent = { type: 'prepare_started' };
    }
    if (room.players.every((pl) => room.prepareSubmitted[pl.id])) {
      finishPrepareRound(room);
    }
  }

  function finishPrepareRound(room) {
    if (room.status !== 'preparing') return;
    const replacedIds = [];
    for (const p of room.players) {
      if (p.wordConfirmed) continue;
      const votes = room.prepareVotes[p.id] || {};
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
      for (const pl of room.players) {
        if (pl.wordObj && !replacedSet.has(pl.id)) currentEn.add(pl.wordObj.word.en);
      }
      for (const pl of room.players) {
        if (replacedSet.has(pl.id)) {
          const nw = drawFreshWord(room, currentEn);
          pl.wordObj = nw;
          currentEn.add(nw.word.en);
          pl.wordConfirmed = false;
          pl.justReplaced = true;
          room.prepareVotes[pl.id] = {};
        } else {
          pl.justReplaced = false;
        }
      }
      room.prepareRound += 1;
      startPrepareRound(room, replacedIds);
    } else {
      for (const pl of room.players) pl.justReplaced = false;
      room.status = 'playing';
      room.turns = [createTurn(1, room.players)];
      room.currentTurnIndex = 0;
      room.lastEvent = { type: 'game_started' };
    }
  }

  function nudgeRoomProgression(room) {
    // Called after a disconnected human seat is auto-taken over by a Bot so game never stalls
    if (room.status === 'preparing') {
      runBotsPrepare(room);
      if (room.players.every((pl) => room.prepareSubmitted[pl.id])) {
        finishPrepareRound(room);
      }
    } else if (room.status === 'playing') {
      const turn = getCurrentTurn(room);
      if (!turn) return;
      if (turn.phase === 'phase1') {
        maybeAdvanceFromPhase1(room);
      } else if (turn.phase === 'phase2') {
        runBotsPhase2(room);
        if (room.players.every((pl) => turn.phase2Submitted[pl.id])) {
          resolveTurn(room);
        }
      } else if (turn.phase === 'phase3_ask') {
        maybeAdvanceFromPhase3Ask(room);
      } else if (turn.phase === 'phase3_answer') {
        runBotsPhase3Answer(room);
        if (room.players.every((pl) => turn.phase3Submitted[pl.id])) {
          finishPhase3Answer(room);
        }
      }
    }
  }

  // ---------- Failover Backup Serialization & Election ----------

  function serializeBackup(room) {
    return JSON.parse(
      JSON.stringify({
        code: room.code,
        hostId: room.hostId,
        epoch: room.epoch || 0,
        status: room.status,
        packId: room.packId,
        packIds: room.packIds || B.normalizePackIds(room.packId, false),
        winTarget: room.winTarget,
        solvedCount: room.solvedCount,
        players: room.players,
        observers: room.observers || [],
        turns: room.turns,
        currentTurnIndex: room.currentTurnIndex,
        usedWords: Array.from(room.usedWords || []),
        prepareRound: room.prepareRound || 1,
        prepareVotes: room.prepareVotes || {},
        prepareSubmitted: room.prepareSubmitted || {},
        lastEvent: room.lastEvent,
        version: room.version,
      })
    );
  }

  function restoreBackup(backup, newHostId, newEpoch) {
    const clone = JSON.parse(JSON.stringify(backup));
    const oldHostId = clone.hostId;
    clone.usedWords = new Set(clone.usedWords || []);
    clone.observers = Array.isArray(clone.observers) ? clone.observers : [];
    clone.hostId = newHostId;
    clone.epoch = newEpoch;

    if (clone.status === 'lobby') {
      // In lobby, remove the departed old host cleanly
      clone.players = clone.players.filter((p) => p.id !== oldHostId);
      clone.players.forEach((pl, i) => {
        pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
      });
    } else {
      // Mid-game: keep departed old host's column intact, auto-convert to Bot so game never stalls
      // (can reclaim human seat if they rejoin with their saved token!)
      const oldHost = clone.players.find((p) => p.id === oldHostId);
      if (oldHost && !oldHost.isBot) {
        oldHost.isBot = true;
        oldHost.disconnectedHuman = true;
      }
      nudgeRoomProgression(clone);
    }

    return clone;
  }

  function computeFailoverCandidates(backup) {
    if (!backup || !Array.isArray(backup.players)) return [];
    const humans = backup.players.filter((p) => !p.isBot);
    if (!humans.length) return [];
    const oldIdx = humans.findIndex((p) => p.id === backup.hostId);
    if (oldIdx < 0) return humans.slice();
    if (humans.length <= 1) return [];
    const ordered = [];
    for (let offset = 1; offset < humans.length; offset++) {
      const idx = (oldIdx + offset) % humans.length;
      const cand = humans[idx];
      if (cand && cand.id !== backup.hostId) ordered.push(cand);
    }
    return ordered;
  }

  // ---------- Redacted View Serialization ----------

  function serializeRoomForPlayer(room, viewerId) {
    const observersList = room.observers || [];
    const isObserver = observersList.some((o) => o.id === viewerId);

    const playersOut = room.players.map((p) => {
      const isViewer = p.id === viewerId;
      const canSeeWord = isObserver
        ? room.status === 'finished' || p.solved
        : room.status === 'finished' ||
          p.solved ||
          ((room.status === 'preparing' || room.status === 'playing') && !isViewer);
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        isHost: p.id === room.hostId,
        color: p.color,
        solved: p.solved,
        solvedTurn: p.solvedTurn,
        solveRank: p.solveRank,
        wordConfirmed: Boolean(p.wordConfirmed),
        justReplaced: Boolean(p.justReplaced) && !isViewer,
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
            const myVote = isObserver ? null : entry.votes[viewerId];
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
              autoMatched: isObserver ? false : entry.autoMatched,
              followup: null,
            };
          }
        } else {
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

    const prepareMyVotes = {};
    if (room.status === 'preparing') {
      for (const p of room.players) {
        if (p.id === viewerId) continue;
        const v = ((room.prepareVotes && room.prepareVotes[p.id]) || {})[viewerId];
        if (v) prepareMyVotes[p.id] = v;
      }
    }

    return {
      mode: 'online',
      transport: 'p2p',
      roomCode: room.code,
      epoch: room.epoch || 0,
      hostId: room.hostId,
      status: room.status,
      packId: room.packId,
      packIds: Array.isArray(room.packIds) ? room.packIds.slice() : B.normalizePackIds(room.packId, false),
      winTarget: room.winTarget,
      solvedCount: room.solvedCount,
      players: playersOut,
      observers: observersList.map((o) => ({ id: o.id, name: o.name })),
      isObserver,
      turns: turnsOut,
      currentTurnIndex: room.currentTurnIndex,
      prepareRound: room.prepareRound || 1,
      prepareMyVotes,
      prepareSubmitted: Object.assign({}, room.prepareSubmitted || {}),
      viewerId,
      lastEvent: room.lastEvent,
      version: room.version,
    };
  }

  function applyActionToRoom(room, playerId, token, action, payload) {
    if (action === 'leave') {
      const obsIdx = (room.observers || []).findIndex(
        (o) => o.id === playerId && o.token === token
      );
      if (obsIdx >= 0) {
        room.observers.splice(obsIdx, 1);
        return { ok: true };
      }
    }
    const player = room.players.find((p) => p.id === playerId && p.token === token);
    if (!player) return { error: 'unauthorized' };
    const isHost = player.id === room.hostId;

    if (action === 'settings') {
      if (!isHost || room.status !== 'lobby') return { error: 'host_only' };
      if (Array.isArray(payload.packIds)) {
        room.packIds = B.normalizePackIds(payload.packIds, true);
        room.packId = room.packIds.length === 1 ? room.packIds[0] : 'mixed';
      } else if (payload.packId && (payload.packId === 'mixed' || B.WORD_PACKS[payload.packId])) {
        room.packId = payload.packId;
        room.packIds = B.normalizePackIds(payload.packId, false);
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
        wordConfirmed: false,
        justReplaced: false,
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
      if (!room.packIds || !room.packIds.length) return { error: 'no_word_pack' };
      room.usedWords = new Set();
      const currentEn = new Set();
      room.players.forEach((pl, i) => {
        const w = drawFreshWord(room, currentEn);
        pl.wordObj = w;
        currentEn.add(w.word.en);
        pl.solved = false;
        pl.solvedTurn = null;
        pl.solveRank = null;
        pl.wordConfirmed = false;
        pl.justReplaced = false;
        pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
      });
      room.winTarget = Math.max(1, Math.min(room.winTarget, room.players.length));
      room.solvedCount = 0;
      room.status = 'preparing';
      room.turns = [];
      room.currentTurnIndex = 0;
      room.prepareRound = 1;
      room.prepareVotes = {};
      for (const pl of room.players) room.prepareVotes[pl.id] = {};
      startPrepareRound(room, []);
      return { ok: true };
    }

    if (action === 'prepare/vote') {
      if (room.status !== 'preparing') return { error: 'not_preparing' };
      if (room.prepareSubmitted[player.id]) return { error: 'already_submitted' };
      const targetId = String(payload.targetPlayerId || '');
      const vote = String(payload.vote || '');
      if (targetId === player.id || !['know', 'unknown'].includes(vote)) return { error: 'invalid_vote' };
      const target = room.players.find((pl) => pl.id === targetId);
      if (!target || target.wordConfirmed) return { error: 'invalid_target' };
      if (!room.prepareVotes[targetId]) room.prepareVotes[targetId] = {};
      room.prepareVotes[targetId][player.id] = vote;
      return { ok: true };
    }

    if (action === 'prepare/submit') {
      if (room.status !== 'preparing') return { error: 'not_preparing' };
      const targets = getTargetsForPrepare(room, player.id);
      if (payload.knowAll) {
        for (const t of targets) {
          if (!room.prepareVotes[t.id]) room.prepareVotes[t.id] = {};
          room.prepareVotes[t.id][player.id] = 'know';
        }
      } else {
        if (!targets.every((t) => Boolean((room.prepareVotes[t.id] || {})[player.id]))) {
          return { error: 'incomplete_votes' };
        }
      }
      room.prepareSubmitted[player.id] = true;
      runBotsPrepare(room);
      if (room.players.every((pl) => room.prepareSubmitted[pl.id])) {
        finishPrepareRound(room);
      }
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
      room.usedWords = new Set();
      room.prepareRound = 1;
      room.prepareVotes = {};
      room.prepareSubmitted = {};
      room.lastEvent = null;
      // Clean out any disconnected humans who were auto-converted to bots mid-game
      room.players = room.players.filter((pl) => !pl.disconnectedHuman);
      for (const pl of room.players) {
        pl.wordObj = null;
        pl.solved = false;
        pl.solvedTurn = null;
        pl.solveRank = null;
        pl.wordConfirmed = false;
        pl.justReplaced = false;
      }
      // Promote waiting observers into the player roster up to MAX_PLAYERS
      const remainingObs = [];
      for (const obs of room.observers || []) {
        if (room.players.length < MAX_PLAYERS) {
          room.players.push({
            id: obs.id,
            token: obs.token,
            name: obs.name,
            isBot: false,
            color: B.PLAYER_COLORS[room.players.length % B.PLAYER_COLORS.length],
            wordObj: null,
            solved: false,
            solvedTurn: null,
            solveRank: null,
            wordConfirmed: false,
            justReplaced: false,
          });
        } else {
          remainingObs.push(obs);
        }
      }
      room.observers = remainingObs;
      room.players.forEach((pl, i) => {
        pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
      });
      return { ok: true };
    }

    if (action === 'leave') {
      if (room.status === 'lobby' && !isHost) {
        room.players = room.players.filter((pl) => pl.id !== player.id);
        room.players.forEach((pl, i) => {
          pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
        });
      } else if (!isHost) {
        player.isBot = true;
        player.disconnectedHuman = true;
        nudgeRoomProgression(room);
      }
      return { ok: true };
    }

    return { error: 'unknown_action' };
  }

  // ---------- PeerJS P2P Transport + Automatic Host Failover ----------

  let activePeer = null;
  let role = null; // 'host' | 'guest'
  let hostRoom = null;
  let hostConns = new Map(); // playerId -> DataConnection
  let guestConn = null;
  let guestSession = null; // { roomCode, playerId, token, epoch }
  let latestBackup = null;
  let heartbeatTimer = null;
  let lastPongAt = 0;
  let failoverInProgress = false;
  let intentionalLeave = false;
  let connectionGen = 0;

  let stateCallback = null;
  let disconnectCallback = null;
  let failoverCallback = null;

  function setCallbacks({ onState, onDisconnect, onFailover }) {
    stateCallback = onState || null;
    disconnectCallback = onDisconnect || null;
    failoverCallback = onFailover || null;
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function cleanup() {
    connectionGen += 1;
    stopHeartbeat();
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
    latestBackup = null;
    failoverInProgress = false;
  }

  function keepSignalingAlive(peer) {
    peer.on('disconnected', () => {
      if (peer.destroyed || activePeer !== peer) return;
      setTimeout(() => {
        if (!peer.destroyed && peer.disconnected && activePeer === peer) {
          try { peer.reconnect(); } catch (_) {}
        }
      }, 1000);
    });
  }

  function broadcastHostRoom() {
    if (!hostRoom) return;
    hostRoom.version += 1;
    const backup = serializeBackup(hostRoom);
    const observerIds = new Set((hostRoom.observers || []).map((o) => o.id));
    for (const [pid, conn] of hostConns.entries()) {
      if (conn && conn.open) {
        try {
          const msg = {
            type: 'state',
            state: serializeRoomForPlayer(hostRoom, pid),
            epoch: hostRoom.epoch || 0,
          };
          // Never send secret backup snapshot to observers
          if (!observerIds.has(pid)) {
            msg.backup = backup;
          }
          conn.send(msg);
        } catch (_) {}
      }
    }
    if (stateCallback) {
      stateCallback(serializeRoomForPlayer(hostRoom, hostRoom.hostId));
    }
  }

  function attachHostPeerListeners(peer) {
    peer.on('connection', (conn) => {
      let boundPlayerId = null;

      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object' || !hostRoom) return;

        if (msg.type === 'ping') {
          try { conn.send({ type: 'pong' }); } catch (_) {}
          return;
        }

        if (msg.type === 'rejoin') {
          const pl = hostRoom.players.find(
            (p) => p.id === msg.playerId && p.token && p.token === msg.token
          );
          if (pl) {
            boundPlayerId = pl.id;
            hostConns.set(pl.id, conn);
            // Reclaim seat if it had been auto-converted to bot during disconnect
            if (pl.disconnectedHuman) {
              pl.isBot = false;
              pl.disconnectedHuman = false;
            }
            const guestState = serializeRoomForPlayer(hostRoom, pl.id);
            conn.send({
              type: 'rejoined',
              roomCode: hostRoom.code,
              playerId: pl.id,
              token: pl.token,
              epoch: hostRoom.epoch || 0,
              state: guestState,
              backup: serializeBackup(hostRoom),
            });
            broadcastHostRoom();
            return;
          }
          const obs = (hostRoom.observers || []).find(
            (o) => o.id === msg.playerId && o.token && o.token === msg.token
          );
          if (obs) {
            boundPlayerId = obs.id;
            hostConns.set(obs.id, conn);
            const obsState = serializeRoomForPlayer(hostRoom, obs.id);
            conn.send({
              type: 'rejoined',
              roomCode: hostRoom.code,
              playerId: obs.id,
              token: obs.token,
              epoch: hostRoom.epoch || 0,
              isObserver: true,
              state: obsState,
            });
            broadcastHostRoom();
            return;
          }
          conn.send({ type: 'error', error: 'unauthorized' });
          return;
        }

        if (msg.type === 'join') {
          const name = String(msg.playerName || '').trim().slice(0, 24);
          if (!name) {
            conn.send({ type: 'error', error: 'name_required' });
            return;
          }
          if (hostRoom.status !== 'lobby') {
            hostRoom.observers = hostRoom.observers || [];
            if (hostRoom.observers.length >= MAX_OBSERVERS) {
              conn.send({ type: 'error', error: 'room_full' });
              return;
            }
            const oid = 'o_' + randHex(8);
            const otok = randHex(24);
            boundPlayerId = oid;
            hostConns.set(oid, conn);
            hostRoom.observers.push({ id: oid, token: otok, name });
            const obsState = serializeRoomForPlayer(hostRoom, oid);
            conn.send({
              type: 'joined',
              roomCode: hostRoom.code,
              playerId: oid,
              token: otok,
              epoch: hostRoom.epoch || 0,
              isObserver: true,
              state: obsState,
            });
            broadcastHostRoom();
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
            wordConfirmed: false,
            justReplaced: false,
          });

          const guestState = serializeRoomForPlayer(hostRoom, pid);
          conn.send({
            type: 'joined',
            roomCode: hostRoom.code,
            playerId: pid,
            token: ptok,
            epoch: hostRoom.epoch || 0,
            state: guestState,
            backup: serializeBackup(hostRoom),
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
        // Only clean up if this is still the active connection for this player
        if (hostConns.get(boundPlayerId) === conn) {
          hostConns.delete(boundPlayerId);
        }
        // Observer disconnect: brief grace period so tab refresh can rejoin cleanly
        const obsExists = (hostRoom.observers || []).some((o) => o.id === boundPlayerId);
        if (obsExists) {
          setTimeout(() => {
            if (!hostRoom || hostConns.has(boundPlayerId)) return;
            const idx = (hostRoom.observers || []).findIndex((o) => o.id === boundPlayerId);
            if (idx >= 0) {
              hostRoom.observers.splice(idx, 1);
              broadcastHostRoom();
            }
          }, 8000);
          return;
        }
        if (hostRoom.status === 'lobby') {
          hostRoom.players = hostRoom.players.filter((pl) => pl.id !== boundPlayerId);
          hostRoom.players.forEach((pl, i) => {
            pl.color = B.PLAYER_COLORS[i % B.PLAYER_COLORS.length];
          });
          broadcastHostRoom();
        } else {
          // Mid-game guest disconnect: convert to Bot after brief grace so game never stalls
          const departing = hostRoom.players.find((pl) => pl.id === boundPlayerId);
          if (departing && !departing.isBot) {
            setTimeout(() => {
              if (!hostRoom || hostConns.has(boundPlayerId)) return;
              const pNow = hostRoom.players.find((pl) => pl.id === boundPlayerId);
              if (pNow && !pNow.isBot && hostRoom.status !== 'lobby') {
                pNow.isBot = true;
                pNow.disconnectedHuman = true;
                nudgeRoomProgression(hostRoom);
                broadcastHostRoom();
              }
            }, 6000);
          }
        }
      });
    });
  }

  function openPeerWithId(peerId, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      if (typeof global.Peer === 'undefined') {
        const err = new Error('p2p_unavailable');
        err.code = 'p2p_unavailable';
        reject(err);
        return;
      }
      const peer = peerId
        ? new global.Peer(peerId, { config: { iceServers: ICE_SERVERS } })
        : new global.Peer({ config: { iceServers: ICE_SERVERS } });

      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { peer.destroy(); } catch (_) {}
          const err = new Error('p2p_timeout');
          err.code = 'p2p_timeout';
          reject(err);
        }
      }, timeoutMs);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(peer);
      });

      peer.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { peer.destroy(); } catch (_) {}
        const e = new Error(err && err.type ? err.type : 'p2p_failed');
        e.code = err && err.type ? err.type : 'p2p_failed';
        reject(e);
      });
    });
  }

  async function openHostPeerWithRetry(attempt = 0) {
    const code = generate8DigitCode();
    try {
      const peer = await openPeerWithId(peerIdForEpoch(code, 0));
      return { peer, code };
    } catch (err) {
      if (err.code === 'unavailable-id' && attempt < 5) {
        return openHostPeerWithRetry(attempt + 1);
      }
      throw err;
    }
  }

  async function createRoom({ playerName, packId = 'mixed', packIds = null, winTarget = 2 }) {
    intentionalLeave = false;
    cleanup();
    const { peer, code } = await openHostPeerWithRetry(0);
    const resolvedPackIds = B.normalizePackIds(packIds || packId, false);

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
      wordConfirmed: false,
      justReplaced: false,
    };

    hostRoom = {
      code,
      hostId: playerId,
      epoch: 0,
      status: 'lobby',
      packId: resolvedPackIds.length === 1 ? resolvedPackIds[0] : 'mixed',
      packIds: resolvedPackIds,
      winTarget: Math.max(1, Math.min(Number(winTarget) || 2, MAX_PLAYERS)),
      solvedCount: 0,
      players: [hostPlayer],
      observers: [],
      turns: [],
      currentTurnIndex: 0,
      usedWords: new Set(),
      prepareRound: 1,
      prepareVotes: {},
      prepareSubmitted: {},
      lastEvent: null,
      version: 1,
    };

    activePeer = peer;
    role = 'host';
    keepSignalingAlive(peer);
    attachHostPeerListeners(peer);

    return {
      roomCode: code,
      playerId,
      token,
      epoch: 0,
      state: serializeRoomForPlayer(hostRoom, playerId),
    };
  }

  function startGuestHeartbeat(conn) {
    stopHeartbeat();
    lastPongAt = Date.now();
    heartbeatTimer = setInterval(() => {
      if (role !== 'guest' || !conn || !conn.open) return;
      if (Date.now() - lastPongAt > HEARTBEAT_TIMEOUT_MS) {
        stopHeartbeat();
        triggerHostFailover();
        return;
      }
      try { conn.send({ type: 'ping' }); } catch (_) {}
    }, HEARTBEAT_INTERVAL_MS);
  }

  function bindGuestConnectionHandlers(conn, peer) {
    guestConn = conn;
    startGuestHeartbeat(conn);

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'pong') {
        lastPongAt = Date.now();
        return;
      }
      if (msg.type === 'state') {
        lastPongAt = Date.now();
        if (msg.backup) latestBackup = msg.backup;
        if (typeof msg.epoch === 'number' && guestSession) {
          guestSession.epoch = msg.epoch;
        }
        if (stateCallback) stateCallback(msg.state);
      }
    });

    conn.on('close', () => {
      if (guestConn !== conn) return;
      stopHeartbeat();
      if (!intentionalLeave && !failoverInProgress) {
        triggerHostFailover();
      }
    });

    conn.on('error', () => {
      if (guestConn !== conn) return;
      stopHeartbeat();
      if (!intentionalLeave && !failoverInProgress) {
        triggerHostFailover();
      }
    });

    // Also monitor WebRTC ICE disconnect for abrupt sleep/network drop
    if (conn.peerConnection) {
      conn.peerConnection.addEventListener('iceconnectionstatechange', () => {
        if (guestConn !== conn) return;
        const st = conn.peerConnection.iceConnectionState;
        if (st === 'failed' && !intentionalLeave && !failoverInProgress) {
          stopHeartbeat();
          triggerHostFailover();
        }
      });
    }
  }

  function handshakeOnPeer(peer, targetPeerId, handshakeMsg, timeoutMs = 14000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const conn = peer.connect(targetPeerId, { reliable: true });

      const detachPeerErr = () => {
        if (typeof peer.off === 'function') {
          try { peer.off('error', onPeerError); } catch (_) {}
        }
      };

      const fail = (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        detachPeerErr();
        try { conn.close(); } catch (_) {}
        const e = new Error(code);
        e.code = code;
        reject(e);
      };

      const onPeerError = (err) => {
        if (settled) return;
        const type = err && err.type;
        if (type === 'peer-unavailable') {
          fail('room_not_found');
        } else if (type) {
          fail('p2p_failed');
        }
      };

      const timer = setTimeout(() => fail('p2p_connect_timeout'), timeoutMs);

      peer.on('error', onPeerError);

      conn.on('open', () => {
        if (settled) return;
        try { conn.send(handshakeMsg); } catch (_) { fail('p2p_connect_timeout'); }
      });

      conn.on('data', (msg) => {
        if (settled || !msg || typeof msg !== 'object') return;
        if (msg.type === 'error') {
          fail(msg.error || 'room_not_found');
          return;
        }
        if (msg.type === 'joined' || msg.type === 'rejoined') {
          settled = true;
          clearTimeout(timer);
          detachPeerErr();
          resolve({ conn, msg });
        }
      });

      conn.on('close', () => {
        if (!settled) fail('p2p_connect_timeout');
      });
      conn.on('error', (err) => {
        if (!settled) {
          fail(err && err.type === 'peer-unavailable' ? 'room_not_found' : 'p2p_connect_timeout');
        }
      });
    });
  }

  async function connectAndHandshake(targetPeerId, handshakeMsg, timeoutMs = 14000) {
    const peer = await openPeerWithId(null, 15000);
    try {
      const { conn, msg } = await handshakeOnPeer(peer, targetPeerId, handshakeMsg, timeoutMs);
      return { peer, conn, msg };
    } catch (err) {
      try { peer.destroy(); } catch (_) {}
      throw err;
    }
  }

  async function joinRoom(code, { playerName, startEpoch = 0 }) {
    intentionalLeave = false;
    cleanup();
    const myGen = connectionGen;

    // Open ONE PeerJS signaling session, then connect to startEpoch (and only probe
    // subsequent failover epochs if signaling explicitly reports peer-unavailable).
    const peer = await openPeerWithId(null, 15000);
    if (myGen !== connectionGen) {
      try { peer.destroy(); } catch (_) {}
      throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    }

    let lastErr = null;
    for (let ep = startEpoch; ep <= startEpoch + 2; ep++) {
      if (myGen !== connectionGen) {
        try { peer.destroy(); } catch (_) {}
        throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
      }
      try {
        const { conn, msg } = await handshakeOnPeer(
          peer,
          peerIdForEpoch(code, ep),
          { type: 'join', playerName },
          ep === startEpoch ? 14000 : 4500
        );
        if (myGen !== connectionGen) {
          try { conn.close(); } catch (_) {}
          try { peer.destroy(); } catch (_) {}
          throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        }
        activePeer = peer;
        role = 'guest';
        keepSignalingAlive(peer);
        guestSession = {
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          token: msg.token,
          epoch: msg.epoch || ep,
        };
        if (msg.backup) latestBackup = msg.backup;
        bindGuestConnectionHandlers(conn, peer);
        return {
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          token: msg.token,
          epoch: guestSession.epoch,
          state: msg.state,
        };
      } catch (err) {
        lastErr = err;
        // Only probe higher failover epochs when signaling explicitly says this epoch ID doesn't exist
        if (err.code !== 'room_not_found') {
          try { peer.destroy(); } catch (_) {}
          throw err;
        }
      }
    }
    try { peer.destroy(); } catch (_) {}
    throw lastErr || Object.assign(new Error('room_not_found'), { code: 'room_not_found' });
  }

  async function rejoinRoom(code, playerId, token, startEpoch = 0) {
    intentionalLeave = false;
    cleanup();
    const myGen = connectionGen;

    const peer = await openPeerWithId(null, 12000);
    if (myGen !== connectionGen) {
      try { peer.destroy(); } catch (_) {}
      throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
    }

    // Probe current epoch first (instant for guest refresh), then wait briefly and
    // probe subsequent epochs (catches an old host refreshing while failover promotes).
    const probePlan = [
      { ep: startEpoch, delayMs: 0 },
      { ep: startEpoch + 1, delayMs: 1000 },
      { ep: startEpoch + 1, delayMs: 1600 },
      { ep: startEpoch + 2, delayMs: 400 },
      { ep: startEpoch + 3, delayMs: 400 },
    ];
    let lastErr = null;
    for (const step of probePlan) {
      if (intentionalLeave || myGen !== connectionGen) {
        try { peer.destroy(); } catch (_) {}
        throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
      }
      if (step.delayMs > 0) {
        await new Promise((r) => setTimeout(r, step.delayMs));
      }
      if (intentionalLeave || myGen !== connectionGen) {
        try { peer.destroy(); } catch (_) {}
        throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
      }
      try {
        const { conn, msg } = await handshakeOnPeer(
          peer,
          peerIdForEpoch(code, step.ep),
          { type: 'rejoin', playerId, token },
          step.ep === startEpoch ? 6000 : 4000
        );
        if (myGen !== connectionGen) {
          try { conn.close(); } catch (_) {}
          try { peer.destroy(); } catch (_) {}
          throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        }
        activePeer = peer;
        role = 'guest';
        keepSignalingAlive(peer);
        guestSession = {
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          token: msg.token,
          epoch: msg.epoch || step.ep,
        };
        if (msg.backup) latestBackup = msg.backup;
        bindGuestConnectionHandlers(conn, peer);
        return {
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          token: msg.token,
          epoch: guestSession.epoch,
          state: msg.state,
        };
      } catch (err) {
        lastErr = err;
        if (err.code !== 'room_not_found' && err.code !== 'p2p_connect_timeout') {
          try { peer.destroy(); } catch (_) {}
          throw err;
        }
      }
    }
    try { peer.destroy(); } catch (_) {}
    throw lastErr || Object.assign(new Error('room_not_found'), { code: 'room_not_found' });
  }

  async function triggerHostFailover() {
    if (failoverInProgress || intentionalLeave) return;
    if (!guestSession) {
      cleanup();
      if (disconnectCallback) disconnectCallback();
      return;
    }

    failoverInProgress = true;
    stopHeartbeat();

    // Tear down dead guest connection/peer while keeping backup & session
    const savedBackup = latestBackup;
    const savedSession = Object.assign({}, guestSession);
    if (guestConn) {
      try { guestConn.close(); } catch (_) {}
      guestConn = null;
    }
    if (activePeer) {
      try { activePeer.destroy(); } catch (_) {}
      activePeer = null;
    }

    // Observers never receive the secret backup snapshot, so they simply reconnect to the next epoch host
    if (!savedBackup) {
      if (failoverCallback) {
        failoverCallback({ stage: 'reconnecting', candidateName: '' });
      }
      const baseEp = savedSession.epoch || 0;
      const probePlan = [
        { ep: baseEp + 1, delayMs: 900 },
        { ep: baseEp + 1, delayMs: 1400 },
        { ep: baseEp + 1, delayMs: 1600 },
        { ep: baseEp + 2, delayMs: 900 },
        { ep: baseEp + 2, delayMs: 1400 },
        { ep: baseEp + 3, delayMs: 900 },
      ];
      for (const step of probePlan) {
        if (intentionalLeave) return;
        await new Promise((r) => setTimeout(r, step.delayMs));
        try {
          const { peer, conn, msg } = await connectAndHandshake(
            peerIdForEpoch(savedSession.roomCode, step.ep),
            {
              type: 'rejoin',
              playerId: savedSession.playerId,
              token: savedSession.token,
            },
            3500
          );
          activePeer = peer;
          role = 'guest';
          guestSession = {
            roomCode: msg.roomCode,
            playerId: msg.playerId,
            token: msg.token,
            epoch: msg.epoch || step.ep,
          };
          if (msg.backup) latestBackup = msg.backup;
          failoverInProgress = false;
          bindGuestConnectionHandlers(conn, peer);
          if (failoverCallback) {
            failoverCallback({
              stage: 'reconnected',
              isMe: false,
              newHostName: '',
              epoch: guestSession.epoch,
            });
          }
          if (stateCallback) stateCallback(msg.state);
          return;
        } catch (_) {}
      }
      cleanup();
      if (disconnectCallback) disconnectCallback();
      return;
    }

    const candidates = computeFailoverCandidates(savedBackup);
    if (!candidates.length) {
      cleanup();
      if (disconnectCallback) disconnectCallback();
      return;
    }

    const baseEpoch = savedBackup.epoch || 0;

    for (let step = 0; step < candidates.length; step++) {
      if (intentionalLeave) return;
      const cand = candidates[step];
      const targetEpoch = baseEpoch + 1 + step;
      const targetPeerId = peerIdForEpoch(savedBackup.code, targetEpoch);

      if (cand.id === savedSession.playerId) {
        // I am elected as the new Host!
        if (failoverCallback) {
          failoverCallback({ stage: 'promoting', candidateName: B.I18N.pickText(cand.name) });
        }
        try {
          const newPeer = await openPeerWithId(targetPeerId, 12000);
          hostRoom = restoreBackup(savedBackup, savedSession.playerId, targetEpoch);
          activePeer = newPeer;
          role = 'host';
          hostConns.clear();
          guestSession = null;
          latestBackup = null;
          failoverInProgress = false;
          keepSignalingAlive(newPeer);
          attachHostPeerListeners(newPeer);
          if (failoverCallback) {
            failoverCallback({
              stage: 'promoted',
              isMe: true,
              newHostName: B.I18N.pickText(cand.name),
              epoch: targetEpoch,
            });
          }
          broadcastHostRoom();
          return;
        } catch (_) {
          // Could not bind host peer; fail through
        }
      } else {
        // Another player is elected new Host — wait briefly and reconnect to them
        if (failoverCallback) {
          failoverCallback({
            stage: 'reconnecting',
            candidateName: B.I18N.pickText(cand.name),
          });
        }
        // Try connecting up to 4 times over ~5.5s+ to give the new host time to register
        const retryDelays = [800, 1200, 1500, 1800];
        for (let attempt = 0; attempt < retryDelays.length; attempt++) {
          if (intentionalLeave) return;
          await new Promise((r) => setTimeout(r, retryDelays[attempt]));
          try {
            const { peer, conn, msg } = await connectAndHandshake(
              targetPeerId,
              {
                type: 'rejoin',
                playerId: savedSession.playerId,
                token: savedSession.token,
              },
              3500
            );
            activePeer = peer;
            role = 'guest';
            guestSession = {
              roomCode: msg.roomCode,
              playerId: msg.playerId,
              token: msg.token,
              epoch: msg.epoch || targetEpoch,
            };
            if (msg.backup) latestBackup = msg.backup;
            failoverInProgress = false;
            bindGuestConnectionHandlers(conn, peer);
            if (failoverCallback) {
              failoverCallback({
                stage: 'reconnected',
                isMe: false,
                newHostName: B.I18N.pickText(cand.name),
                epoch: guestSession.epoch,
              });
            }
            if (stateCallback) stateCallback(msg.state);
            return;
          } catch (_) {
            // retry or advance to next candidate
          }
        }
      }
    }

    // All failover candidates failed
    cleanup();
    if (disconnectCallback) disconnectCallback();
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
    intentionalLeave = true;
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
    rejoinRoom,
    sendAction,
    leaveRoom,
    cleanup,
    _internal: {
      peerIdForEpoch,
      generate8DigitCode,
      serializeRoomForPlayer,
      serializeBackup,
      restoreBackup,
      computeFailoverCandidates,
      applyActionToRoom,
    },
  };
})(window);
