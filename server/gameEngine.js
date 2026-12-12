// Pure Cabo Game Engine (Real Playing Card Deck, 2-6 Players, Snap-Throw Matching, Music State)

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function isRedSuit(suit) {
  return suit === '♥' || suit === '♦';
}

export function getCardValue(rank, suit) {
  if (rank === 'A') return 0;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return isRedSuit(suit) ? -1 : 13;
  return Number.parseInt(rank, 10);
}

export function getCardPower(cardOrValue) {
  const rank = typeof cardOrValue === 'object' && cardOrValue !== null ? cardOrValue.rank : null;
  const value = typeof cardOrValue === 'object' && cardOrValue !== null ? cardOrValue.value : cardOrValue;
  if (rank === '7' || rank === '8' || value === 7 || value === 8) return 'peek';
  if (rank === '9' || rank === '10' || value === 9 || value === 10) return 'spy';
  if (rank === 'J' || rank === 'Q' || value === 11 || value === 12) return 'swap';
  return null;
}

export function formatCardName(card) {
  if (!card) return '';
  return `${card.rank}${card.suit}`;
}

export function createDeck() {
  const raw = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      raw.push({
        rank,
        suit,
        value: getCardValue(rank, suit),
      });
    }
  }
  // Fisher-Yates shuffle
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  // Assign opaque sequential IDs AFTER shuffling so IDs leak zero info
  return raw.map((card, idx) => ({
    id: `c_${Date.now().toString(36)}_${idx}`,
    rank: card.rank,
    suit: card.suit,
    value: card.value,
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

export function parseMusicUrl(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return null;

  // YouTube patterns
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch) {
    return {
      provider: 'youtube',
      url,
      embedId: ytMatch[1],
    };
  }

  // Spotify patterns
  const spMatch = url.match(
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/
  );
  if (spMatch) {
    return {
      provider: 'spotify',
      url,
      embedId: `${spMatch[1]}/${spMatch[2]}`,
    };
  }

  // Direct audio / radio stream URL
  if (/^https?:\/\/.+/i.test(url)) {
    return {
      provider: 'audio',
      url,
      embedId: null,
    };
  }

  return null;
}

export function createRoom({ code, hostId, hostName, settings = {} }) {
  return {
    code,
    hostId,
    settings: {
      maxPlayers: clampInt(settings.maxPlayers ?? 6, 2, 6),
      scoreLimit: settings.scoreLimit === 50 ? 50 : 100,
      caboPenalty: settings.caboPenalty === 5 ? 5 : 10,
      resetOnExact100: settings.resetOnExact100 !== false,
      kamikazeEnabled: settings.kamikazeEnabled !== false,
      anyoneCanDj: settings.anyoneCanDj !== false,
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
    canMatchDiscard: false,
    drawPile: [],
    discardPile: [],
    privateReveal: null,
    publicReveal: null,
    lastAction: null,
    roundSummary: null,
    botMemory: {},
    music: {
      provider: null, // 'youtube' | 'spotify' | 'audio' | null
      url: '',
      embedId: null,
      title: '',
      djId: null,
      djName: '',
      isPlaying: false,
      positionSec: 0,
      updatedAt: Date.now(),
    },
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
  return { ok: true, player };
}

export function removePlayer(room, playerId) {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return { ok: false };
  room.players.splice(idx, 1);

  if (room.players.length === 0) {
    return { ok: true, empty: true };
  }

  if (room.hostId === playerId) {
    const nextHuman = room.players.find((p) => !p.isBot) || room.players[0];
    room.hostId = nextHuman.id;
  }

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
    maxPlayers: clampInt(newSettings.maxPlayers ?? room.settings.maxPlayers, Math.max(2, room.players.length), 6),
    scoreLimit: newSettings.scoreLimit === 50 ? 50 : 100,
    caboPenalty: newSettings.caboPenalty === 5 ? 5 : 10,
    resetOnExact100: newSettings.resetOnExact100 !== false,
    kamikazeEnabled: newSettings.kamikazeEnabled !== false,
    anyoneCanDj: newSettings.anyoneCanDj !== false,
  };
  return { ok: true };
}

export function setTableMusic(room, playerId, { url, title }) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if (!room.settings.anyoneCanDj && room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can control table music' };
  }

  if (!url || !String(url).trim()) {
    room.music = {
      provider: null,
      url: '',
      embedId: null,
      title: '',
      djId: null,
      djName: '',
      isPlaying: false,
      positionSec: 0,
      updatedAt: Date.now(),
    };
    return { ok: true };
  }

  const parsed = parseMusicUrl(url);
  if (!parsed) {
    return { ok: false, error: 'Paste a valid YouTube, Spotify, or direct audio URL' };
  }

  room.music = {
    provider: parsed.provider,
    url: parsed.url,
    embedId: parsed.embedId,
    title: String(title || '').trim().slice(0, 60) || (parsed.provider === 'youtube' ? 'YouTube Track' : parsed.provider === 'spotify' ? 'Spotify Track' : 'Table Audio'),
    djId: player.id,
    djName: player.name,
    isPlaying: true,
    positionSec: 0,
    updatedAt: Date.now(),
  };
  return { ok: true };
}

export function controlTableMusic(room, playerId, { action, positionSec }) {
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if (!room.settings.anyoneCanDj && room.hostId !== playerId) {
    return { ok: false, error: 'Only the host can control table music' };
  }
  if (!room.music.provider) return { ok: false, error: 'No track loaded' };

  const now = Date.now();
  const currentPos = room.music.isPlaying
    ? room.music.positionSec + Math.max(0, (now - room.music.updatedAt) / 1000)
    : room.music.positionSec;

  if (action === 'play') {
    room.music.isPlaying = true;
    room.music.positionSec = typeof positionSec === 'number' ? Math.max(0, positionSec) : currentPos;
    room.music.updatedAt = now;
  } else if (action === 'pause') {
    room.music.isPlaying = false;
    room.music.positionSec = typeof positionSec === 'number' ? Math.max(0, positionSec) : currentPos;
    room.music.updatedAt = now;
  } else if (action === 'seek' && typeof positionSec === 'number') {
    room.music.positionSec = Math.max(0, positionSec);
    room.music.updatedAt = now;
  } else if (action === 'stop') {
    room.music = {
      provider: null,
      url: '',
      embedId: null,
      title: '',
      djId: null,
      djName: '',
      isPlaying: false,
      positionSec: 0,
      updatedAt: now,
    };
  }
  room.music.djId = player.id;
  room.music.djName = player.name;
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
  room.canMatchDiscard = false;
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
      room.botMemory[p.id] = {
        [p.hand[0].id]: p.hand[0].value,
        [p.hand[1].id]: p.hand[1].value,
      };
      p.initialPeekIndices = [0, 1];
    }
  }

  room.discardPile.push(room.drawPile.pop());
  room.currentPlayerIndex = room.startingPlayerIndex % room.players.length;
  room.turnStep = 'choose_action';
  room.phase = 'initial_peek';
  room.lastAction = {
    type: 'round_start',
    playerId: null,
    playerName: '',
    summary: `Round ${room.round} started — peek at 2 cards!`,
    timestamp: Date.now(),
  };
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
    room.lastAction = {
      type: 'turn_start',
      playerId: current.id,
      playerName: current.name,
      summary: `${current.name}'s turn!`,
      timestamp: Date.now(),
    };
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
    summary: `${current.name} drew from Deck.`,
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
  room.canMatchDiscard = true;

  if (current.isBot && room.botMemory[current.id]) {
    delete room.botMemory[current.id][replaced.id];
    room.botMemory[current.id][taken.id] = taken.value;
  }

  room.lastAction = {
    type: 'draw_discard',
    playerId,
    playerName: current.name,
    summary: `${current.name} took ${formatCardName(taken)} & threw ${formatCardName(replaced)}.`,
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
  room.canMatchDiscard = true;

  const power = getCardPower(card);
  if (power === 'peek') {
    room.turnStep = 'resolve_peek';
    room.lastAction = {
      type: 'power_peek',
      playerId,
      playerName: current.name,
      summary: `${current.name} threw ${formatCardName(card)} — PEEK!`,
      timestamp: Date.now(),
    };
    return { ok: true, power };
  }
  if (power === 'spy') {
    room.turnStep = 'resolve_spy';
    room.lastAction = {
      type: 'power_spy',
      playerId,
      playerName: current.name,
      summary: `${current.name} threw ${formatCardName(card)} — SPY!`,
      timestamp: Date.now(),
    };
    return { ok: true, power };
  }
  if (power === 'swap') {
    room.turnStep = 'resolve_swap';
    room.lastAction = {
      type: 'power_swap',
      playerId,
      playerName: current.name,
      summary: `${current.name} threw ${formatCardName(card)} — SWAP!`,
      timestamp: Date.now(),
    };
    return { ok: true, power };
  }

  room.lastAction = {
    type: 'discard_drawn',
    playerId,
    playerName: current.name,
    summary: `${current.name} threw ${formatCardName(card)}.`,
    timestamp: Date.now(),
  };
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
    room.canMatchDiscard = true;
    if (current.isBot && room.botMemory[current.id]) {
      room.botMemory[current.id][drawn.id] = drawn.value;
    }

    const thrownLabel = selectedCards.map(formatCardName).join(' + ');
    room.lastAction = {
      type: 'swap_drawn',
      playerId,
      playerName: current.name,
      summary: `${current.name} swapped & threw ${thrownLabel}.`,
      timestamp: Date.now(),
    };
    advanceTurn(room);
    return { ok: true, matched: true };
  } else {
    room.discardPile.push(drawn);
    room.canMatchDiscard = true;
    const penaltyCard = drawFromPile(room);
    if (penaltyCard) {
      current.hand.push(penaltyCard);
    }

    const vals = selectedCards.map(formatCardName).join(' & ');
    const msg = `${current.name} mismatched (${vals})! +1 penalty card.`;
    room.publicReveal = {
      playerId,
      playerName: current.name,
      cards: selectedCards.map((c) => ({ cardId: c.id, rank: c.rank, suit: c.suit, value: c.value })),
      message: msg,
    };
    room.lastAction = {
      type: 'mismatch_penalty',
      playerId,
      playerName: current.name,
      summary: msg,
      timestamp: Date.now(),
    };

    if (!penaltyCard) {
      endRound(room, 'deck_exhausted');
      return { ok: true, matched: false };
    }
    advanceTurn(room);
    return { ok: true, matched: false };
  }
}

/**
 * Any player (including the one who just threw!) can throw a card from their hand
 * matching the value of the top card on the Discard Pile.
 */
export function throwMatchCard(room, playerId, cardId) {
  if (room.phase !== 'playing') return { ok: false, error: 'Game is not in playing phase' };
  if (!room.canMatchDiscard || room.discardPile.length === 0) {
    return { ok: false, error: 'Wait until a card has been thrown first' };
  }

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };

  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return { ok: false, error: 'Card not found in your hand' };

  const card = player.hand[cardIdx];
  const topDiscard = room.discardPile[room.discardPile.length - 1];

  if (card.value === topDiscard.value) {
    player.hand.splice(cardIdx, 1);
    room.discardPile.push(card);
    room.publicReveal = null;

    if (room.botMemory[playerId]) {
      delete room.botMemory[playerId][card.id];
    }

    // Adjust privateReveal index if the player threw one of their own cards while viewing
    if (room.privateReveal && room.privateReveal.targetPlayerId === playerId) {
      if (room.privateReveal.cardId === card.id) {
        room.privateReveal = null;
        if (room.turnStep === 'viewing_peek') {
          advanceTurn(room);
        }
      } else {
        const newIdx = player.hand.findIndex((c) => c.id === room.privateReveal.cardId);
        if (newIdx !== -1) room.privateReveal.cardIndex = newIdx;
      }
    }

    room.lastAction = {
      type: 'snap_match',
      playerId,
      playerName: player.name,
      summary: `${player.name} snapped matching ${formatCardName(card)} onto Discard!`,
      timestamp: Date.now(),
    };

    if (player.hand.length === 0) {
      endRound(room, 'empty_hand');
      return { ok: true, matched: true, emptyHand: true };
    }
    return { ok: true, matched: true };
  } else {
    // Mismatch penalty: reveal card briefly + draw 1 penalty card
    const penaltyCard = drawFromPile(room);
    if (penaltyCard) {
      player.hand.push(penaltyCard);
    }
    const msg = `${player.name} snapped ${formatCardName(card)} on ${formatCardName(topDiscard)} — mismatch! +1 penalty card.`;
    room.publicReveal = {
      playerId,
      playerName: player.name,
      cards: [{ cardId: card.id, rank: card.rank, suit: card.suit, value: card.value }],
      message: msg,
    };
    room.lastAction = {
      type: 'mismatch_penalty',
      playerId,
      playerName: player.name,
      summary: msg,
      timestamp: Date.now(),
    };

    if (!penaltyCard) {
      endRound(room, 'deck_exhausted');
    }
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
    room.lastAction = {
      type: 'resolved_peek',
      playerId,
      playerName: current.name,
      summary: `${current.name} peeked at card #${handIndex + 1}.`,
      timestamp: Date.now(),
    };
    advanceTurn(room);
    return { ok: true };
  }

  room.privateReveal = {
    playerId,
    targetPlayerId: playerId,
    cardIndex: handIndex,
    cardId: card.id,
    rank: card.rank,
    suit: card.suit,
    value: card.value,
    kind: 'peek',
  };
  room.turnStep = 'viewing_peek';
  room.lastAction = {
    type: 'resolved_peek',
    playerId,
    playerName: current.name,
    summary: `${current.name} peeked at card #${handIndex + 1}.`,
    timestamp: Date.now(),
  };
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
    room.lastAction = {
      type: 'resolved_spy',
      playerId,
      playerName: current.name,
      summary: `${current.name} spied on ${target.name}'s #${targetIndex + 1}.`,
      timestamp: Date.now(),
    };
    advanceTurn(room);
    return { ok: true };
  }

  room.privateReveal = {
    playerId,
    targetPlayerId,
    targetPlayerName: target.name,
    cardIndex: targetIndex,
    cardId: card.id,
    rank: card.rank,
    suit: card.suit,
    value: card.value,
    kind: 'spy',
  };
  room.turnStep = 'viewing_peek';
  room.lastAction = {
    type: 'resolved_spy',
    playerId,
    playerName: current.name,
    summary: `${current.name} spied on ${target.name}'s #${targetIndex + 1}.`,
    timestamp: Date.now(),
  };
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

  for (const botId of Object.keys(room.botMemory)) {
    if (botId === current.id) {
      delete room.botMemory[botId][myCard.id];
    }
    if (botId === target.id) {
      delete room.botMemory[botId][theirCard.id];
    }
  }

  room.lastAction = {
    type: 'resolved_swap',
    playerId,
    playerName: current.name,
    summary: `${current.name} swapped #${myIndex + 1} with ${target.name}'s #${targetIndex + 1}.`,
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

  room.lastAction = {
    type: 'call_cabo',
    playerId,
    playerName: current.name,
    summary: `${current.name} called CABO! Final turns!`,
    timestamp: Date.now(),
  };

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
  room.canMatchDiscard = false;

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
  const sortedByTotal = [...playerResults].sort((a, b) => a.newScore - b.newScore);
  const winners = gameOver
    ? sortedByTotal.filter((r) => r.newScore === sortedByTotal[0].newScore).map((r) => r.playerId)
    : [];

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
 * Sanitizes room state for a specific player so hidden card values/ranks/suits are NEVER leaked.
 */
export function getClientState(room, viewerId) {
  const revealAll = room.phase === 'round_end' || room.phase === 'game_end';
  const currentPlayer = room.players[room.currentPlayerIndex];
  const isViewerTurn = room.phase === 'playing' && currentPlayer?.id === viewerId;
  const topDiscard = room.discardPile.length > 0 ? room.discardPile[room.discardPile.length - 1] : null;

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
    canMatchDiscard: room.canMatchDiscard,
    drawPileCount: room.drawPile.length,
    discardTop: topDiscard
      ? { id: topDiscard.id, rank: topDiscard.rank, suit: topDiscard.suit, value: topDiscard.value }
      : null,
    discardCount: room.discardPile.length,
    drawnCard: isViewerTurn && room.turnStep === 'drawn_decision' ? room.drawnCard : null,
    privateReveal:
      room.privateReveal && room.privateReveal.playerId === viewerId
        ? room.privateReveal
        : null,
    publicReveal: room.publicReveal,
    lastAction: room.lastAction,
    roundSummary: room.roundSummary,
    music: room.music,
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
            rank: showValue ? card.rank : null,
            suit: showValue ? card.suit : null,
            value: showValue ? card.value : null,
            revealed: showValue,
          };
        }),
      };
    }),
  };
}
