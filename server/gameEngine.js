// Pure Cabo Game Engine (Official Rules + Configurable Variants)

export const CARD_POWERS = {
  7: 'peek',
  8: 'peek',
  9: 'spy',
  10: 'spy',
  11: 'swap',
  12: 'swap',
};

export function getCardPower(value) {
  return CARD_POWERS[value] ?? null;
}

export function createDeck() {
  const values = [0, 0, 13, 13];
  for (let v = 1; v <= 12; v++) {
    values.push(v, v, v, v);
  }
  // Fisher-Yates shuffle
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  // Assign opaque sequential IDs AFTER shuffling so IDs leak zero info
  return values.map((value, idx) => ({
    id: `c_${Date.now().toString(36)}_${idx}`,
    value,
  }));
}

export function generateRoomCode(existingCodes = new Set()) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let attempt = 0; attempt < 50; attempt++) {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

export function createRoom({ code, hostId, hostName, settings = {} }) {
  return {
    code,
    hostId,
    settings: {
      maxPlayers: clampInt(settings.maxPlayers ?? 4, 2, 4),
      scoreLimit: settings.scoreLimit === 50 ? 50 : 100,
      caboPenalty: settings.caboPenalty === 5 ? 5 : 10,
      resetOnExact100: settings.resetOnExact100 !== false,
      kamikazeEnabled: settings.kamikazeEnabled !== false,
    },
    players: [
      createPlayer({ id: hostId, name: sanitizeName(hostName), isBot: false }),
    ],
    phase: 'lobby', // lobby | initial_peek | playing | round_end | game_end
    round: 0,
    startingPlayerIndex: 0,
    currentPlayerIndex: 0,
    turnStep: 'choose_action', // choose_action | drawn_decision | resolve_peek | resolve_spy | resolve_swap | viewing_peek
    drawnCard: null,
    caboCallerId: null,
    finalTurnsRemaining: 0,
    drawPile: [],
    discardPile: [],
    privateReveal: null,
    publicReveal: null,
    lastAction: null,
    logs: [],
    roundSummary: null,
    botMemory: {}, // { [botId]: { [cardId]: value } }
  };
}

export function createPlayer({ id, name, isBot = false }) {
  return {
    id,
    name: sanitizeName(name),
    isBot,
    connected: true,
    ready: isBot,
    score: 0,
    hand: [],
    initialPeekIndices: [],
    initialPeekDone: isBot,
  };
}

function sanitizeName(name) {
  const trimmed = String(name || '').trim().slice(0, 18);
  return trimmed || 'Player';
}

function clampInt(val, min, max) {
  const n = Number.parseInt(val, 10);
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function addLog(room, text, type = 'info') {
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    type,
    timestamp: Date.now(),
  };
  room.logs = [entry, ...room.logs].slice(0, 40);
}

export function addPlayer(room, { id, name, isBot = false }) {
  const existing = room.players.find((p) => p.id === id);
  if (existing) {
    existing.connected = true;
    if (name) existing.name = sanitizeName(name);
    return { ok: true, player: existing, rejoined: true };
  }
  if (room.phase !== 'lobby') {
    return { ok: false, error: 'Game already in progress' };
  }
  if (room.players.length >= room.settings.maxPlayers) {
    return { ok: false, error: 'Room is full' };
  }
  const player = createPlayer({ id, name, isBot });
  room.players.push(player);
  addLog(room, `${player.name} joined the table.`, 'system');
  return { ok: true, player };
}

export function removePlayer(room, playerId) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { ok: false };
  const [removed] = room.players.splice(idx, 1);

  if (room.players.length === 0) {
    return { ok: true, empty: true };
  }

  if (room.hostId === playerId) {
    const nextHuman = room.players.find((p) => !p.isBot) || room.players[0];
    room.hostId = nextHuman.id;
  }

  addLog(room, `${removed.name} left the table.`, 'system');

  if (room.phase !== 'lobby' && room.players.filter((p) => !p.isBot).length === 0) {
    room.phase = 'lobby';
    return { ok: true, resetToLobby: true };
  }

  if (room.phase === 'playing') {
    if (idx < room.currentPlayerIndex) {
      room.currentPlayerIndex--;
    } else if (room.currentPlayerIndex >= room.players.length) {
      room.currentPlayerIndex = 0;
    }
  }

  return { ok: true };
}

export function updateSettings(room, playerId, newSettings) {
  if (room.hostId !== playerId) return { ok: false, error: 'Only host can change settings' };
  if (room.phase !== 'lobby') return { ok: false, error: 'Can only change settings in lobby' };
  room.settings = {
    maxPlayers: clampInt(newSettings.maxPlayers ?? room.settings.maxPlayers, Math.max(2, room.players.length), 4),
    scoreLimit: newSettings.scoreLimit === 50 ? 50 : 100,
    caboPenalty: newSettings.caboPenalty === 5 ? 5 : 10,
    resetOnExact100: newSettings.resetOnExact100 !== false,
    kamikazeEnabled: newSettings.kamikazeEnabled !== false,
  };
  return { ok: true };
}

export function startGame(room, playerId) {
  if (room.hostId !== playerId) return { ok: false, error: 'Only host can start the game' };
  if (room.players.length < 2) return { ok: false, error: 'Need at least 2 players to start' };

  room.round = 0;
  room.startingPlayerIndex = 0;
  for (const p of room.players) {
    p.score = 0;
  }
  room.logs = [];
  startRound(room);
  return { ok: true };
}

export function startRound(room) {
  room.round += 1;
  const deck = createDeck();
  room.drawPile = deck;
  room.discardPile = [];
  room.drawnCard = null;
  room.caboCallerId = null;
  room.finalTurnsRemaining = 0;
  room.privateReveal = null;
  room.publicReveal = null;
  room.roundSummary = null;
  room.botMemory = {};

  for (const p of room.players) {
    p.hand = [
      room.drawPile.pop(),
      room.drawPile.pop(),
      room.drawPile.pop(),
      room.drawPile.pop(),
    ];
    p.initialPeekIndices = [];
    p.initialPeekDone = p.isBot;
    if (p.isBot) {
      // Bots remember their first 2 cards
      room.botMemory[p.id] = {
        [p.hand[0].id]: p.hand[0].value,
        [p.hand[1].id]: p.hand[1].value,
      };
      p.initialPeekIndices = [0, 1];
    }
  }

  // Flip first card to start Discard Pile
  room.discardPile.push(room.drawPile.pop());

  room.currentPlayerIndex = room.startingPlayerIndex % room.players.length;
  room.turnStep = 'choose_action';
  room.phase = 'initial_peek';

  addLog(room, `Round ${room.round} started! Each player peeks at 2 of their cards.`, 'round');
  checkInitialPeekComplete(room);
}

export function initialPeekCard(room, playerId, cardIndex) {
  if (room.phase !== 'initial_peek') return { ok: false, error: 'Not in initial peek phase' };
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if (player.initialPeekDone) return { ok: false, error: 'You already finished peeking' };
  if (cardIndex < 0 || cardIndex >= player.hand.length) return { ok: false, error: 'Invalid card' };

  if (player.initialPeekIndices.includes(cardIndex)) {
    return { ok: true };
  }
  if (player.initialPeekIndices.length >= 2) {
    return { ok: false, error: 'You can only peek at 2 cards' };
  }
  player.initialPeekIndices.push(cardIndex);
  return { ok: true };
}

export function finishInitialPeek(room, playerId) {
  if (room.phase !== 'initial_peek') return { ok: false, error: 'Not in initial peek phase' };
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if (player.initialPeekIndices.length < 2) {
    return { ok: false, error: 'Peek at 2 cards before continuing' };
  }
  player.initialPeekDone = true;
  checkInitialPeekComplete(room);
  return { ok: true };
}

function checkInitialPeekComplete(room) {
  if (room.players.every((p) => p.initialPeekDone)) {
    room.phase = 'playing';
    room.turnStep = 'choose_action';
    const current = room.players[room.currentPlayerIndex];
    addLog(room, `Everyone is ready. ${current.name}'s turn!`, 'turn');
  }
}

function getCurrentPlayer(room) {
  return room.players[room.currentPlayerIndex];
}

function drawFromPile(room) {
  if (room.drawPile.length === 0) {
    if (room.discardPile.length <= 1) {
      return null;
    }
    const top = room.discardPile.pop();
    const recycled = room.discardPile;
    for (let i = recycled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [recycled[i], recycled[j]] = [recycled[j], recycled[i]];
    }
    room.drawPile = recycled;
    room.discardPile = [top];
    addLog(room, 'Draw pile empty — discard pile reshuffled!', 'system');
  }
  return room.drawPile.pop();
}

export function drawDeck(room, playerId) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'choose_action') return { ok: false, error: 'Invalid turn step' };

  room.publicReveal = null;
  const card = drawFromPile(room);
  if (!card) {
    endRound(room, 'deck_exhausted');
    return { ok: true };
  }

  room.drawnCard = card;
  room.turnStep = 'drawn_decision';
  room.lastAction = {
    type: 'draw_deck',
    playerId,
    playerName: current.name,
    summary: `${current.name} drew a card from the deck.`,
    timestamp: Date.now(),
  };
  return { ok: true };
}

export function drawDiscardAndSwap(room, playerId, handIndex) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'choose_action') return { ok: false, error: 'Invalid turn step' };
  if (room.discardPile.length === 0) return { ok: false, error: 'Discard pile is empty' };
  if (handIndex < 0 || handIndex >= current.hand.length) return { ok: false, error: 'Invalid hand card' };

  room.publicReveal = null;
  const taken = room.discardPile.pop();
  const replaced = current.hand[handIndex];
  current.hand[handIndex] = taken;
  room.discardPile.push(replaced);

  // Update bot memory if any bot tracks its own card
  if (current.isBot && room.botMemory[current.id]) {
    delete room.botMemory[current.id][replaced.id];
    room.botMemory[current.id][taken.id] = taken.value;
  }

  const msg = `${current.name} took ${taken.value} from Discard and swapped it with slot #${handIndex + 1} (discarded ${replaced.value}).`;
  addLog(room, msg, 'action');
  room.lastAction = {
    type: 'draw_discard',
    playerId,
    playerName: current.name,
    summary: msg,
    timestamp: Date.now(),
  };

  advanceTurn(room);
  return { ok: true };
}

export function discardDrawnCard(room, playerId) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'drawn_decision' || !room.drawnCard) {
    return { ok: false, error: 'No drawn card to discard' };
  }

  const card = room.drawnCard;
  room.drawnCard = null;
  room.discardPile.push(card);

  const power = getCardPower(card.value);
  if (power === 'peek') {
    room.turnStep = 'resolve_peek';
    const msg = `${current.name} discarded ${card.value} — PEEK power activated!`;
    addLog(room, msg, 'power');
    room.lastAction = { type: 'power_peek', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    return { ok: true, power };
  }
  if (power === 'spy') {
    room.turnStep = 'resolve_spy';
    const msg = `${current.name} discarded ${card.value} — SPY power activated!`;
    addLog(room, msg, 'power');
    room.lastAction = { type: 'power_spy', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    return { ok: true, power };
  }
  if (power === 'swap') {
    room.turnStep = 'resolve_swap';
    const msg = `${current.name} discarded ${card.value} — SWAP power activated!`;
    addLog(room, msg, 'power');
    room.lastAction = { type: 'power_swap', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    return { ok: true, power };
  }

  const msg = `${current.name} discarded ${card.value}.`;
  addLog(room, msg, 'action');
  room.lastAction = { type: 'discard_drawn', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
  advanceTurn(room);
  return { ok: true, power: null };
}

export function swapDrawnWithHand(room, playerId, handIndices) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'drawn_decision' || !room.drawnCard) {
    return { ok: false, error: 'No drawn card to swap' };
  }

  if (!Array.isArray(handIndices) || handIndices.length === 0) {
    return { ok: false, error: 'Select at least 1 card in your hand' };
  }

  const uniqueIndices = [...new Set(handIndices)].sort((a, b) => a - b);
  if (uniqueIndices.some((i) => i < 0 || i >= current.hand.length)) {
    return { ok: false, error: 'Invalid card selection' };
  }

  const drawn = room.drawnCard;
  room.drawnCard = null;

  const selectedCards = uniqueIndices.map((i) => current.hand[i]);
  const allMatch = selectedCards.every((c) => c.value === selectedCards[0].value);

  if (allMatch) {
    // Discard all selected cards, place drawn card at first selected index
    const firstIdx = uniqueIndices[0];
    const newHand = [];
    for (let i = 0; i < current.hand.length; i++) {
      if (i === firstIdx) {
        newHand.push(drawn);
      } else if (!uniqueIndices.includes(i)) {
        newHand.push(current.hand[i]);
      }
    }
    current.hand = newHand;
    for (const c of selectedCards) {
      room.discardPile.push(c);
      if (current.isBot && room.botMemory[current.id]) {
        delete room.botMemory[current.id][c.id];
      }
    }
    if (current.isBot && room.botMemory[current.id]) {
      room.botMemory[current.id][drawn.id] = drawn.value;
    }

    const msg =
      selectedCards.length > 1
        ? `${current.name} matched ${selectedCards.length}× "${selectedCards[0].value}" and swapped in a new card!`
        : `${current.name} swapped a card and discarded ${selectedCards[0].value}.`;
    addLog(room, msg, selectedCards.length > 1 ? 'power' : 'action');
    room.lastAction = { type: 'swap_drawn', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    advanceTurn(room);
    return { ok: true, matched: true };
  } else {
    // Mismatch penalty: reveal attempted cards briefly, return them face-down, discard drawn card, draw 1 penalty card!
    room.discardPile.push(drawn);
    const penaltyCard = drawFromPile(room);
    if (penaltyCard) {
      current.hand.push(penaltyCard);
    }

    const vals = selectedCards.map((c) => c.value).join(' & ');
    const msg = `${current.name} tried to multi-discard (${vals}) — mismatch! +1 penalty card.`;
    room.publicReveal = {
      playerId,
      playerName: current.name,
      cards: selectedCards.map((c) => ({ cardId: c.id, value: c.value })),
      message: msg,
    };
    addLog(room, msg, 'penalty');
    room.lastAction = { type: 'mismatch_penalty', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };

    if (!penaltyCard) {
      endRound(room, 'deck_exhausted');
      return { ok: true, matched: false };
    }
    advanceTurn(room);
    return { ok: true, matched: false };
  }
}

export function resolvePeek(room, playerId, handIndex) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not playing' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'resolve_peek') return { ok: false, error: 'Not resolving Peek' };
  if (handIndex < 0 || handIndex >= current.hand.length) return { ok: false, error: 'Invalid card' };

  const card = current.hand[handIndex];
  if (current.isBot) {
    room.botMemory[current.id] = room.botMemory[current.id] || {};
    room.botMemory[current.id][card.id] = card.value;
    const msg = `${current.name} peeked at their card #${handIndex + 1}.`;
    addLog(room, msg, 'power');
    room.lastAction = { type: 'resolved_peek', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    advanceTurn(room);
    return { ok: true };
  }

  room.privateReveal = {
    playerId,
    targetPlayerId: playerId,
    cardIndex: handIndex,
    cardId: card.id,
    value: card.value,
    kind: 'peek',
  };
  room.turnStep = 'viewing_peek';
  const msg = `${current.name} peeked at their card #${handIndex + 1}.`;
  addLog(room, msg, 'power');
  room.lastAction = { type: 'resolved_peek', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
  return { ok: true };
}

export function resolveSpy(room, playerId, targetPlayerId, targetIndex) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not playing' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'resolve_spy') return { ok: false, error: 'Not resolving Spy' };
  if (targetPlayerId === playerId) return { ok: false, error: 'Spy must target an opponent' };

  const target = room.players.find((p) => p.id === targetPlayerId);
  if (!target) return { ok: false, error: 'Target player not found' };
  if (targetIndex < 0 || targetIndex >= target.hand.length) return { ok: false, error: 'Invalid target card' };

  const card = target.hand[targetIndex];
  if (current.isBot) {
    room.botMemory[current.id] = room.botMemory[current.id] || {};
    room.botMemory[current.id][card.id] = card.value;
    const msg = `${current.name} spied on ${target.name}'s card #${targetIndex + 1}.`;
    addLog(room, msg, 'power');
    room.lastAction = { type: 'resolved_spy', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
    advanceTurn(room);
    return { ok: true };
  }

  room.privateReveal = {
    playerId,
    targetPlayerId,
    targetPlayerName: target.name,
    cardIndex: targetIndex,
    cardId: card.id,
    value: card.value,
    kind: 'spy',
  };
  room.turnStep = 'viewing_peek';
  const msg = `${current.name} spied on ${target.name}'s card #${targetIndex + 1}.`;
  addLog(room, msg, 'power');
  room.lastAction = { type: 'resolved_spy', playerId, playerName: current.name, summary: msg, timestamp: Date.now() };
  return { ok: true };
}

export function dismissPeekReveal(room, playerId) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not playing' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'viewing_peek') return { ok: false, error: 'No reveal to dismiss' };

  room.privateReveal = null;
  advanceTurn(room);
  return { ok: true };
}

export function resolveSwap(room, playerId, myIndex, targetPlayerId, targetIndex) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not playing' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'resolve_swap') return { ok: false, error: 'Not resolving Swap' };
  if (targetPlayerId === playerId) return { ok: false, error: 'Must swap with an opponent' };

  const target = room.players.find((p) => p.id === targetPlayerId);
  if (!target) return { ok: false, error: 'Target player not found' };
  if (myIndex < 0 || myIndex >= current.hand.length) return { ok: false, error: 'Invalid own card' };
  if (targetIndex < 0 || targetIndex >= target.hand.length) return { ok: false, error: 'Invalid target card' };

  const myCard = current.hand[myIndex];
  const theirCard = target.hand[targetIndex];
  current.hand[myIndex] = theirCard;
  target.hand[targetIndex] = myCard;

  // Update bot memories: swapped card is unknown unless bot spied it previously
  for (const botId of Object.keys(room.botMemory)) {
    if (botId === current.id) {
      delete room.botMemory[botId][myCard.id];
    }
    if (botId === target.id) {
      delete room.botMemory[botId][theirCard.id];
    }
  }

  const msg = `${current.name} swapped their #${myIndex + 1} with ${target.name}'s #${targetIndex + 1} (blindly!).`;
  addLog(room, msg, 'power');
  room.lastAction = {
    type: 'resolved_swap',
    playerId,
    playerName: current.name,
    summary: msg,
    timestamp: Date.now(),
  };

  advanceTurn(room);
  return { ok: true };
}

export function callCabo(room, playerId) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not playing' };
  const current = getCurrentPlayer(room);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (room.turnStep !== 'choose_action') return { ok: false, error: 'Can only call Cabo at the start of your turn' };
  if (room.caboCallerId !== null) return { ok: false, error: 'Cabo has already been called this round' };

  room.publicReveal = null;
  room.caboCallerId = playerId;
  room.finalTurnsRemaining = room.players.length - 1;

  const msg = `${current.name} called CABO! Everyone else gets 1 final turn.`;
  addLog(room, msg, 'cabo');
  room.lastAction = {
    type: 'call_cabo',
    playerId,
    playerName: current.name,
    summary: msg,
    timestamp: Date.now(),
  };

  // Cabo caller's turn ends immediately; move to next player WITHOUT decrementing finalTurnsRemaining yet
  room.currentPlayerIndex = (room.currentPlayerIndex + 1) % room.players.length;
  room.turnStep = 'choose_action';
  return { ok: true };
}

function advanceTurn(room) {
  if (room.caboCallerId !== null) {
    room.finalTurnsRemaining -= 1;
    if (room.finalTurnsRemaining <= 0) {
      endRound(room, 'cabo');
      return;
    }
  }
  room.currentPlayerIndex = (room.currentPlayerIndex + 1) % room.players.length;
  room.turnStep = 'choose_action';
}

function isKamikazeHand(hand) {
  if (hand.length !== 4) return false;
  const sorted = hand.map((c) => c.value).sort((a, b) => a - b);
  return sorted[0] === 12 && sorted[1] === 12 && sorted[2] === 13 && sorted[3] === 13;
}

export function endRound(room, reason = 'cabo') {
  room.drawnCard = null;
  room.privateReveal = null;
  room.publicReveal = null;

  const rawScores = room.players.map((p) => ({
    playerId: p.id,
    name: p.name,
    hand: p.hand.map((c) => ({ ...c })),
    handSum: p.hand.reduce((sum, c) => sum + c.value, 0),
    kamikaze: room.settings.kamikazeEnabled && isKamikazeHand(p.hand),
  }));

  const minHandSum = Math.min(...rawScores.map((r) => r.handSum));
  const kamikazePlayer = rawScores.find((r) => r.kamikaze);

  const playerResults = rawScores.map((r) => {
    let roundPoints = r.handSum;
    let caboSuccess = null;
    let caboPenaltyApplied = false;

    if (kamikazePlayer) {
      roundPoints = r.playerId === kamikazePlayer.playerId ? 0 : 50;
    } else if (room.caboCallerId === r.playerId) {
      if (r.handSum <= minHandSum) {
        roundPoints = 0;
        caboSuccess = true;
      } else {
        roundPoints = r.handSum + room.settings.caboPenalty;
        caboSuccess = false;
        caboPenaltyApplied = true;
      }
    }

    const player = room.players.find((p) => p.id === r.playerId);
    const prevScore = player.score;
    let newScore = prevScore + roundPoints;
    let resetTo50 = false;

    if (room.settings.resetOnExact100 && newScore === 100 && room.settings.scoreLimit === 100) {
      newScore = 50;
      resetTo50 = true;
    }

    player.score = newScore;
    player.ready = player.isBot;

    return {
      ...r,
      roundPoints,
      caboSuccess,
      caboPenaltyApplied,
      prevScore,
      newScore,
      resetTo50,
    };
  });

  const gameOver = playerResults.some((r) => r.newScore > room.settings.scoreLimit);

  // Determine lowest score for round highlight / game winner
  const sortedByTotal = [...playerResults].sort((a, b) => a.newScore - b.newScore);
  const winners = gameOver
    ? sortedByTotal.filter((r) => r.newScore === sortedByTotal[0].newScore).map((r) => r.playerId)
    : [];

  // Next round starts with the round's lowest hand score player (or next clockwise)
  const lowestRoundPlayer = [...playerResults].sort((a, b) => a.roundPoints - b.roundPoints)[0];
  const nextStarterIdx = room.players.findIndex((p) => p.id === lowestRoundPlayer.playerId);
  room.startingPlayerIndex = nextStarterIdx >= 0 ? nextStarterIdx : (room.startingPlayerIndex + 1) % room.players.length;

  room.roundSummary = {
    round: room.round,
    reason,
    caboCallerId: room.caboCallerId,
    kamikazePlayerId: kamikazePlayer?.playerId ?? null,
    results: playerResults,
    gameOver,
    winners,
  };

  room.phase = gameOver ? 'game_end' : 'round_end';

  if (kamikazePlayer) {
    addLog(room, `KAMIKAZE! ${kamikazePlayer.name} held two 12s & two 13s — 0 pts for them, +50 for everyone else!`, 'cabo');
  } else if (room.caboCallerId) {
    const callerRes = playerResults.find((r) => r.playerId === room.caboCallerId);
    if (callerRes?.caboSuccess) {
      addLog(room, `${callerRes.name} won their CABO call (0 points)!`, 'cabo');
    } else if (callerRes) {
      addLog(room, `${callerRes.name}'s CABO failed (+${room.settings.caboPenalty} penalty)!`, 'penalty');
    }
  }
}

export function readyNextRound(room, playerId) {
  if (room.phase !== 'round_end') return { ok: false, error: 'Not at round end' };
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  player.ready = true;
  if (room.players.every((p) => p.ready)) {
    startRound(room);
  }
  return { ok: true };
}

export function playAgain(room, playerId) {
  if (room.hostId !== playerId) return { ok: false, error: 'Only host can restart the game' };
  if (room.phase !== 'game_end' && room.phase !== 'round_end') {
    return { ok: false, error: 'Game has not ended' };
  }
  return startGame(room, playerId);
}

/**
 * Sanitizes room state for a specific player so hidden card values are NEVER leaked.
 */
export function getClientState(room, viewerId) {
  const revealAll = room.phase === 'round_end' || room.phase === 'game_end';
  const currentPlayer = room.players[room.currentPlayerIndex];
  const isViewerTurn = room.phase === 'playing' && currentPlayer?.id === viewerId;

  return {
    code: room.code,
    hostId: room.hostId,
    viewerId,
    settings: room.settings,
    phase: room.phase,
    round: room.round,
    currentPlayerId: currentPlayer?.id ?? null,
    turnStep: room.turnStep,
    caboCallerId: room.caboCallerId,
    finalTurnsRemaining: room.finalTurnsRemaining,
    drawPileCount: room.drawPile.length,
    discardTop: room.discardPile.length > 0 ? room.discardPile[room.discardPile.length - 1] : null,
    discardCount: room.discardPile.length,
    drawnCard: isViewerTurn && room.turnStep === 'drawn_decision' ? room.drawnCard : null,
    privateReveal:
      room.privateReveal && room.privateReveal.playerId === viewerId
        ? room.privateReveal
        : null,
    publicReveal: room.publicReveal,
    lastAction: room.lastAction,
    logs: room.logs,
    roundSummary: room.roundSummary,
    players: room.players.map((p) => {
      const isViewer = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        connected: p.connected,
        ready: p.ready,
        score: p.score,
        initialPeekDone: p.initialPeekDone,
        initialPeekCount: p.initialPeekIndices.length,
        hand: p.hand.map((card, idx) => {
          const visibleInitialPeek =
            room.phase === 'initial_peek' &&
            isViewer &&
            !p.initialPeekDone &&
            p.initialPeekIndices.includes(idx);

          const visiblePrivatePeek =
            room.privateReveal &&
            room.privateReveal.playerId === viewerId &&
            room.privateReveal.targetPlayerId === p.id &&
            room.privateReveal.cardIndex === idx;

          const showValue = Boolean(revealAll || visibleInitialPeek || visiblePrivatePeek);
          return {
            id: card.id,
            value: showValue ? card.value : null,
            revealed: showValue,
          };
        }),
      };
    }),
  };
}
