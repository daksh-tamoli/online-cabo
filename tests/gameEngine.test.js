import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPlayer,
  callCabo,
  createDeck,
  createRoom,
  discardDrawnCard,
  dismissPeekReveal,
  drawDeck,
  drawDiscardAndSwap,
  endRound,
  finishInitialPeek,
  getClientState,
  initialPeekCard,
  resolvePeek,
  resolveSpy,
  resolveSwap,
  startGame,
  swapDrawnWithHand,
} from '../server/gameEngine.js';
import { performBotStep } from '../server/botAI.js';

test('deck has exact official 52-card Cabo distribution', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52);
  const counts = {};
  for (const c of deck) {
    counts[c.value] = (counts[c.value] || 0) + 1;
  }
  assert.equal(counts[0], 2);
  assert.equal(counts[13], 2);
  for (let v = 1; v <= 12; v++) {
    assert.equal(counts[v], 4, `Expected 4 copies of ${v}`);
  }
});

test('getClientState never leaks hidden opponent or unpeeked cards', () => {
  const room = createRoom({ code: 'ABCDE', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');

  assert.equal(room.phase, 'initial_peek');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 2);

  const p1View = getClientState(room, 'p1');
  const p1Hand = p1View.players[0].hand;
  const p2Hand = p1View.players[1].hand;

  assert.equal(p1Hand[0].revealed, true);
  assert.notEqual(p1Hand[0].value, null);
  assert.equal(p1Hand[1].revealed, false);
  assert.equal(p1Hand[1].value, null);
  assert.equal(p1Hand[2].revealed, true);
  assert.equal(p1Hand[3].value, null);

  for (const card of p2Hand) {
    assert.equal(card.revealed, false);
    assert.equal(card.value, null);
  }
});

test('multi-discard matching shrinks hand and mismatch gives +1 penalty card', () => {
  const room = createRoom({ code: 'MULTI', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 1);
  finishInitialPeek(room, 'p1');
  initialPeekCard(room, 'p2', 0);
  initialPeekCard(room, 'p2', 1);
  finishInitialPeek(room, 'p2');

  // Set deterministic hands & deck
  room.players[0].hand = [
    { id: 'a1', value: 5 },
    { id: 'a2', value: 9 },
    { id: 'a3', value: 5 },
    { id: 'a4', value: 11 },
  ];
  room.drawPile.push({ id: 'd_low', value: 1 });

  assert.equal(drawDeck(room, 'p1').ok, true);
  const resMatch = swapDrawnWithHand(room, 'p1', [0, 2]);
  assert.equal(resMatch.ok, true);
  assert.equal(resMatch.matched, true);
  assert.equal(room.players[0].hand.length, 3);
  assert.equal(room.players[0].hand[0].value, 1);

  // Now p2 tries mismatch
  room.players[1].hand = [
    { id: 'b1', value: 3 },
    { id: 'b2', value: 8 },
    { id: 'b3', value: 4 },
    { id: 'b4', value: 6 },
  ];
  room.drawPile.push({ id: 'd_pen', value: 2 });
  room.drawPile.push({ id: 'd_draw', value: 7 });

  assert.equal(drawDeck(room, 'p2').ok, true);
  const resMismatch = swapDrawnWithHand(room, 'p2', [0, 1]);
  assert.equal(resMismatch.ok, true);
  assert.equal(resMismatch.matched, false);
  assert.equal(room.players[1].hand.length, 5);
  assert.ok(room.publicReveal);
});

test('power cards 7/8 Peek, 9/10 Spy, 11/12 Swap resolve properly', () => {
  const room = createRoom({ code: 'POWER', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 1);
  finishInitialPeek(room, 'p1');
  initialPeekCard(room, 'p2', 0);
  initialPeekCard(room, 'p2', 1);
  finishInitialPeek(room, 'p2');

  // Peek (7)
  room.drawPile.push({ id: 'p7', value: 7 });
  drawDeck(room, 'p1');
  discardDrawnCard(room, 'p1');
  assert.equal(room.turnStep, 'resolve_peek');
  resolvePeek(room, 'p1', 3);
  assert.equal(room.turnStep, 'viewing_peek');
  assert.equal(getClientState(room, 'p1').privateReveal.value, room.players[0].hand[3].value);
  assert.equal(getClientState(room, 'p2').privateReveal, null);
  dismissPeekReveal(room, 'p1');
  assert.equal(room.currentPlayerIndex, 1);

  // Spy (10)
  room.drawPile.push({ id: 's10', value: 10 });
  drawDeck(room, 'p2');
  discardDrawnCard(room, 'p2');
  assert.equal(room.turnStep, 'resolve_spy');
  resolveSpy(room, 'p2', 'p1', 1);
  assert.equal(getClientState(room, 'p2').privateReveal.value, room.players[0].hand[1].value);
  dismissPeekReveal(room, 'p2');
  assert.equal(room.currentPlayerIndex, 0);

  // Swap (12)
  const p1Before = room.players[0].hand[2].id;
  const p2Before = room.players[1].hand[0].id;
  room.drawPile.push({ id: 'sw12', value: 12 });
  drawDeck(room, 'p1');
  discardDrawnCard(room, 'p1');
  assert.equal(room.turnStep, 'resolve_swap');
  resolveSwap(room, 'p1', 2, 'p2', 0);
  assert.equal(room.players[0].hand[2].id, p2Before);
  assert.equal(room.players[1].hand[0].id, p1Before);
});

test('cabo call scoring, exact-100 reset to 50, and kamikaze rule', () => {
  const room = createRoom({ code: 'SCORE', hostId: 'p1', hostName: 'Alice' });
  addPlayer(room, { id: 'p2', name: 'Bob' });
  startGame(room, 'p1');
  initialPeekCard(room, 'p1', 0);
  initialPeekCard(room, 'p1', 1);
  finishInitialPeek(room, 'p1');
  initialPeekCard(room, 'p2', 0);
  initialPeekCard(room, 'p2', 1);
  finishInitialPeek(room, 'p2');

  room.players[0].hand = [
    { id: 'c1', value: 0 },
    { id: 'c2', value: 1 },
    { id: 'c3', value: 2 },
    { id: 'c4', value: 1 },
  ]; // sum = 4
  room.players[1].hand = [
    { id: 'd1', value: 5 },
    { id: 'd2', value: 5 },
    { id: 'd3', value: 5 },
    { id: 'd4', value: 5 },
  ]; // sum = 20

  room.players[1].score = 80; // 80 + 20 = 100 -> resets to 50!

  callCabo(room, 'p1');
  assert.equal(room.caboCallerId, 'p1');
  assert.equal(room.finalTurnsRemaining, 1);

  // p2 takes final turn (draw and discard non-power)
  room.drawPile.push({ id: 'f1', value: 6 });
  drawDeck(room, 'p2');
  discardDrawnCard(room, 'p2');

  assert.equal(room.phase, 'round_end');
  assert.equal(room.players[0].score, 0); // won Cabo -> 0 pts
  assert.equal(room.players[1].score, 50); // hit exact 100 -> reset to 50

  // Kamikaze test
  room.players[0].hand = [
    { id: 'k1', value: 12 },
    { id: 'k2', value: 13 },
    { id: 'k3', value: 12 },
    { id: 'k4', value: 13 },
  ];
  endRound(room, 'cabo');
  assert.equal(room.players[0].score, 0);
  assert.equal(room.players[1].score, 50); // 50 + 50 -> 100 -> resets to 50!
  assert.equal(room.roundSummary.kamikazePlayerId, 'p1');
});

test('AI bots complete a full round cleanly without deadlocks', () => {
  const room = createRoom({ code: 'BOTS1', hostId: 'b1', hostName: 'Bot1' });
  room.players[0].isBot = true;
  room.players[0].initialPeekDone = true;
  addPlayer(room, { id: 'b2', name: 'Bot2', isBot: true });
  addPlayer(room, { id: 'b3', name: 'Bot3', isBot: true });
  startGame(room, 'b1');

  let steps = 0;
  while (room.phase === 'playing' && steps < 400) {
    const moved = performBotStep(room);
    assert.equal(moved, true);
    steps++;
  }
  assert.ok(room.phase === 'round_end' || room.phase === 'game_end', `Phase ended at ${room.phase} after ${steps} steps`);
});
