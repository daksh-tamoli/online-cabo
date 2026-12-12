import {
  callCabo,
  discardDrawnCard,
  drawDeck,
  drawDiscardAndSwap,
  getCardPower,
  resolvePeek,
  resolveSpy,
  resolveSwap,
  swapDrawnWithHand,
} from './gameEngine.js';

export function performBotStep(room) {
  if (room.phase !== 'playing') return false;
  const bot = room.players[room.currentPlayerIndex];
  if (!bot || !bot.isBot) return false;

  const mem = room.botMemory[bot.id] || {};
  const knownEntries = bot.hand.map((c, idx) => ({
    idx,
    id: c.id,
    known: mem[c.id] !== undefined,
    value: mem[c.id],
  }));

  if (room.turnStep === 'choose_action') {
    const unknownCount = knownEntries.filter((e) => !e.known).length;
    const knownSum = knownEntries.reduce((s, e) => s + (e.known ? e.value : 0), 0);
    const estTotal = knownSum + unknownCount * 6.2;

    // Call Cabo if confident in low hand
    if (room.caboCallerId === null && ((unknownCount === 0 && knownSum <= 7) || estTotal <= 5)) {
      callCabo(room, bot.id);
      return true;
    }

    const discardTop = room.discardPile[room.discardPile.length - 1];
    if (discardTop) {
      // Find highest known card
      const highestKnown = knownEntries
        .filter((e) => e.known)
        .sort((a, b) => b.value - a.value)[0];

      if (highestKnown && discardTop.value <= highestKnown.value - 3 && discardTop.value <= 5) {
        drawDiscardAndSwap(room, bot.id, highestKnown.idx);
        return true;
      }

      const firstUnknown = knownEntries.find((e) => !e.known);
      if (firstUnknown && discardTop.value <= 2) {
        drawDiscardAndSwap(room, bot.id, firstUnknown.idx);
        return true;
      }
    }

    drawDeck(room, bot.id);
    return true;
  }

  if (room.turnStep === 'drawn_decision' && room.drawnCard) {
    const drawn = room.drawnCard;

    // Check if bot knows 2+ matching cards in hand that are worse than or worth shedding
    const byValue = {};
    for (const e of knownEntries) {
      if (e.known) {
        byValue[e.value] = byValue[e.value] || [];
        byValue[e.value].push(e.idx);
      }
    }
    const matchingPairs = Object.entries(byValue)
      .filter(([, idxs]) => idxs.length >= 2)
      .sort((a, b) => Number(b[0]) * b[1].length - Number(a[0]) * a[1].length);

    if (matchingPairs.length > 0) {
      const [valStr, idxs] = matchingPairs[0];
      if (Number(valStr) * idxs.length > drawn.value) {
        swapDrawnWithHand(room, bot.id, idxs);
        return true;
      }
    }

    // Prefer using power cards unless drawn card replaces a terrible card (12/13)
    const power = getCardPower(drawn.value);
    const highestKnown = knownEntries
      .filter((e) => e.known)
      .sort((a, b) => b.value - a.value)[0];

    if (power && (!highestKnown || highestKnown.value < 12)) {
      discardDrawnCard(room, bot.id);
      return true;
    }

    if (highestKnown && drawn.value <= highestKnown.value - 2) {
      swapDrawnWithHand(room, bot.id, [highestKnown.idx]);
      return true;
    }

    const firstUnknown = knownEntries.find((e) => !e.known);
    if (firstUnknown && drawn.value <= 4) {
      swapDrawnWithHand(room, bot.id, [firstUnknown.idx]);
      return true;
    }

    discardDrawnCard(room, bot.id);
    return true;
  }

  if (room.turnStep === 'resolve_peek') {
    const unknown = knownEntries.find((e) => !e.known);
    const idx = unknown ? unknown.idx : 0;
    resolvePeek(room, bot.id, idx);
    return true;
  }

  if (room.turnStep === 'resolve_spy') {
    const opponents = room.players.filter((p) => p.id !== bot.id && p.hand.length > 0);
    // Prefer an opponent card we don't know yet
    for (const opp of opponents) {
      const unkIdx = opp.hand.findIndex((c) => mem[c.id] === undefined);
      if (unkIdx !== -1) {
        resolveSpy(room, bot.id, opp.id, unkIdx);
        return true;
      }
    }
    const opp = opponents[0];
    resolveSpy(room, bot.id, opp.id, 0);
    return true;
  }

  if (room.turnStep === 'resolve_swap') {
    const opponents = room.players.filter((p) => p.id !== bot.id && p.hand.length > 0);
    const highestKnown = knownEntries
      .filter((e) => e.known)
      .sort((a, b) => b.value - a.value)[0];
    const unknownOwn = knownEntries.find((e) => !e.known);

    const myIdx = highestKnown && highestKnown.value >= 6
      ? highestKnown.idx
      : (unknownOwn ? unknownOwn.idx : 0);

    // Look for a known low opponent card
    let bestOpp = null;
    let bestOppIdx = 0;
    let lowestKnownOppVal = 99;
    for (const opp of opponents) {
      opp.hand.forEach((c, idx) => {
        if (mem[c.id] !== undefined && mem[c.id] < lowestKnownOppVal) {
          lowestKnownOppVal = mem[c.id];
          bestOpp = opp;
          bestOppIdx = idx;
        }
      });
    }

    if (!bestOpp || lowestKnownOppVal > 5) {
      bestOpp = opponents[Math.floor(Math.random() * opponents.length)];
      bestOppIdx = Math.floor(Math.random() * bestOpp.hand.length);
    }

    resolveSwap(room, bot.id, myIdx, bestOpp.id, bestOppIdx);
    return true;
  }

  return false;
}
