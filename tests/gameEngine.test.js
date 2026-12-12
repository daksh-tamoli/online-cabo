import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPlayer,
  callCabo,
  controlTableMusic,
  createDeck,
  createRoom,
  discardDrawnCard,
  dismissPeekReveal,
  drawDeck,
  endRound,
  finishInitialPeek,
  getClientState,
  initialPeekCard,
  parseMusicUrl,
  resolvePeek,
  resolveSpy,
  resolveSwap,
  setTableMusic,
  startGame,
  swapDrawnWithHand,
  throwMatchCard,
} from '../server/gameEngine.js';
import { performBotStep } from '../server/botAI.js';

test('deck has exact 52 real playing cards with A=0, no 1, J=11, Q=12, Black K=13, Red K=-1', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52);
  assert.equal(deck.some((c) => c.rank === '1' || c.value === 1), false);

  const byValue = {};
  for (const c of deck) {
    byValue[c.value] = (byValue[c.value] || 0) + 1;
  }
  assert.equal(byValue[-1], 2); // Red Kings
  assert.equal(byValue[0], 4);  // Aces
  for (let v = 2; v <= 12; v++) {
    assert.equal(byValue[v], 4, `Expected 4 cards of value ${v}`);
  }
  assert.equal(byValue[13], 2); // Black Kings
});

test('getClientState never leaks hidden rank, suit, or value', () => {
  const room = createRoom({ code: 'ABCDE', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');

  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 2);

  const p1View = getClientState(room, 'p1');
  const p1Hand = p1View.players[0].hand;
  const p2Hand = p1View.players[1].hand;

  assert.equal(p1Hand[0].revealed, true);
  assert.ok(p1Hand[0].rank);
  assert.ok(p1Hand[0].suit);
  assert.equal(p1Hand[1].revealed, false);
  assert.equal(p1Hand[1].rank, null);
  assert.equal(p1Hand[1].suit, null);
  assert.equal(p1Hand[1].value, null);

  for (const card of p2Hand) {
    assert.equal(card.revealed, false);
    assert.equal(card.rank, null);
    assert.equal(card.suit, null);
    assert.equal(card.value, null);
  }
});

test('snap throwMatchCard works for self and opponents, penalizes mismatch, and distinguishes Red/Black King', () => {
  const room = createRoom({ code: 'SNAP1', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 1);
  finishInitialPeek(room, 'p1');
  initialPeekCard(room, 'p2', 0);
  initialPeekCard(room, 'p2', 1);
  finishInitialPeek(room, 'p2');

  room.players[0].hand = [
    { id: 'a1', rank: 'K', suit: '♥', value: -1 },
    { id: 'a2', rank: '5', suit: '♠', value: 5 },
    { id: 'a3', rank: 'K', suit: '♠', value: 13 },
    { id: 'a4', rank: 'A', suit: '♣', value: 0 },
  ];
  room.players[1].hand = [
    { id: 'b1', rank: 'K', suit: '♦', value: -1 },
    { id: 'b2', rank: '7', suit: '♥', value: 7 },
    { id: 'b3', rank: '9', suit: '♣', value: 9 },
    { id: 'b4', rank: '2', suit: '♦', value: 2 },
  ];

  // p1 draws Red King (-1) and discards it
  room.drawPile.push({ id: 'dk', rank: 'K', suit: '♦', value: -1 });
  drawDeck(room, 'p1');
  discardDrawnCard(room, 'p1');

  // p1 throws their own matching Red King (K♥, -1)
  const selfSnap = throwMatchCard(room, 'p1', 'a1');
  assert.equal(selfSnap.ok, true);
  assert.equal(selfSnap.matched, true);
  assert.equal(room.players[0].hand.length, 3);

  // p1 tries throwing Black King (K♠, 13) on Red King (-1) -> mismatch penalty!
  const badKingSnap = throwMatchCard(room, 'p1', 'a3');
  assert.equal(badKingSnap.ok, true);
  assert.equal(badKingSnap.matched, false);
  assert.equal(room.players[0].hand.length, 4);

  // p2 throws matching Red King (K♦, -1)
  const oppSnap = throwMatchCard(room, 'p2', 'b1');
  assert.equal(oppSnap.ok, true);
  assert.equal(oppSnap.matched, true);
  assert.equal(room.players[1].hand.length, 3);
});

test('power cards 7/8 Peek, 9/10 Spy, J/Q Swap resolve properly', () => {
  const room = createRoom({ code: 'POWER', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 1);
  finishInitialPeek(room, 'p1');
  initialPeekCard(room, 'p2', 0);
  initialPeekCard(room, 'p2', 1);
  finishInitialPeek(room, 'p2');

  room.drawPile.push({ id: 'p7', rank: '7', suit: '♠', value: 7 });
  drawDeck(room, 'p1');
  discardDrawnCard(room, 'p1');
  assert.equal(room.turnStep, 'resolve_peek');
  resolvePeek(room, 'p1', 3);
  assert.equal(room.turnStep, 'viewing_peek');
  assert.equal(getClientState(room, 'p1').privateReveal.rank, room.players[0].hand[3].rank);
  dismissPeekReveal(room, 'p1');
  assert.equal(room.currentPlayerIndex, 1);

  room.drawPile.push({ id: 's10', rank: '10', suit: '♥', value: 10 });
  drawDeck(room, 'p2');
  discardDrawnCard(room, 'p2');
  assert.equal(room.turnStep, 'resolve_spy');
  resolveSpy(room, 'p2', 'p1', 1);
  dismissPeekReveal(room, 'p2');
  assert.equal(room.currentPlayerIndex, 0);

  const p1Before = room.players[0].hand[2].id;
  const p2Before = room.players[1].hand[0].id;
  room.drawPile.push({ id: 'swQ', rank: 'Q', suit: '♦', value: 12 });
  drawDeck(room, 'p1');
  discardDrawnCard(room, 'p1');
  assert.equal(room.turnStep, 'resolve_swap');
  resolveSwap(room, 'p1', 2, 'p2', 0);
  assert.equal(room.players[0].hand[2].id, p2Before);
  assert.equal(room.players[1].hand[0].id, p1Before);
});

test('supports up to 6 players and bots finish a full round cleanly', () => {
  const room = createRoom({ code: 'SIX66', hostId: 'b1', hostName: 'Bot1', settings: { maxPlayers: 6 } });
  room.players[0].isBot = true;
  room.players[0].initialPeekDone = true;
  for (let i = 2; i <= 6; i++) {
    const res = addPlayer(room, { id: `b${i}`, name: `Bot${i}`, isBot: true });
    assert.equal(res.ok, true);
  }
  assert.equal(room.players.length, 6);
  const fullErr = addPlayer(room, { id: 'b7', name: 'Bot7', isBot: true });
  assert.equal(fullErr.ok, false);

  startGame(room, 'b1');
  let steps = 0;
  while (room.phase === 'playing' && steps < 600) {
    assert.equal(performBotStep(room), true);
    steps++;
  }
  assert.ok(room.phase === 'round_end' || room.phase === 'game_end');
});

test('music URL parsing and synchronized room DJ controls', () => {
  assert.deepEqual(parseMusicUrl('https://youtu.be/dQw4w9WgXcQ'), {
    provider: 'youtube',
    url: 'https://youtu.be/dQw4w9WgXcQ',
    embedId: 'dQw4w9WgXcQ',
  });
  assert.deepEqual(parseMusicUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT'), {
    provider: 'spotify',
    url: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
    embedId: 'track/4cOdK2wGLETKBW3PvgPWqT',
  });

  const room = createRoom({ code: 'MUSIC', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  const setRes = setTableMusic(room, 'p2', {
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    title: 'Lofi Beats',
  });
  assert.equal(setRes.ok, true);
  assert.equal(room.music.provider, 'youtube');
  assert.equal(room.music.embedId, 'jfKfPfyJRdk');
  assert.equal(room.music.djId, 'p2');
  assert.equal(room.music.isPlaying, true);

  controlTableMusic(room, 'p2', { action: 'pause', positionSec: 42 });
  assert.equal(room.music.isPlaying, false);
  assert.equal(room.music.positionSec, 42);
});
