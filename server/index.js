import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  addPlayer,
  callCabo,
  controlTableMusic,
  createRoom,
  discardDrawnCard,
  dismissPeekReveal,
  drawDeck,
  drawDiscardAndSwap,
  finishInitialPeek,
  generateRoomCode,
  getClientState,
  initialPeekCard,
  playAgain,
  readyNextRound,
  removePlayer,
  resolvePeek,
  resolveSpy,
  resolveSwap,
  setTableMusic,
  startGame,
  swapDrawnWithHand,
  throwMatchCard,
  updateSettings,
} from './gameEngine.js';
import { performBotStep } from './botAI.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
}

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new Map();
const botTimers = new Map();
const socketMeta = new Map();

const BOT_NAMES = [
  'Nova (Bot)',
  'Atlas (Bot)',
  'Milo (Bot)',
  'Vega (Bot)',
  'Koda (Bot)',
  'Lyra (Bot)',
];

function emitRoomState(room) {
  for (const [sockId, meta] of socketMeta.entries()) {
    if (meta.roomCode === room.code) {
      const sock = io.sockets.sockets.get(sockId);
      if (sock) {
        sock.emit('room:state', getClientState(room, meta.playerId));
      }
    }
  }
  scheduleBotIfNeeded(room);
}

function clearBotTimer(code) {
  const existing = botTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    botTimers.delete(code);
  }
}

function scheduleBotIfNeeded(room) {
  clearBotTimer(room.code);
  if (room.phase !== 'playing') return;
  const current = room.players[room.currentPlayerIndex];
  if (!current || !current.isBot) return;

  const timer = setTimeout(() => {
    botTimers.delete(room.code);
    if (!rooms.has(room.code)) return;
    const moved = performBotStep(room);
    if (moved) {
      emitRoomState(room);
    }
  }, 950);
  botTimers.set(room.code, timer);
}

function cleanupRoomIfEmpty(room) {
  const hasHuman = room.players.some((p) => !p.isBot && p.connected);
  if (room.players.length === 0) {
    clearBotTimer(room.code);
    rooms.delete(room.code);
    return true;
  }
  if (!hasHuman && room.players.every((p) => p.isBot)) {
    clearBotTimer(room.code);
    rooms.delete(room.code);
    return true;
  }
  return false;
}

function attachSocketToRoom(socket, room, playerId) {
  const prev = socketMeta.get(socket.id);
  if (prev && prev.roomCode !== room.code) {
    socket.leave(prev.roomCode);
  }
  socketMeta.set(socket.id, { roomCode: room.code, playerId });
  socket.join(room.code);
}

io.on('connection', (socket) => {
  socket.on('room:create', ({ playerId, playerName, settings }, ack) => {
    try {
      const code = generateRoomCode(new Set(rooms.keys()));
      const room = createRoom({
        code,
        hostId: playerId,
        hostName: playerName,
        settings,
      });
      rooms.set(code, room);
      attachSocketToRoom(socket, room, playerId);
      emitRoomState(room);
      ack?.({ ok: true, code });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('room:join', ({ code, playerId, playerName }, ack) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) {
      ack?.({ ok: false, error: `Room "${cleanCode}" not found` });
      return;
    }
    const res = addPlayer(room, { id: playerId, name: playerName, isBot: false });
    if (!res.ok) {
      ack?.({ ok: false, error: res.error });
      return;
    }
    attachSocketToRoom(socket, room, playerId);
    emitRoomState(room);
    ack?.({ ok: true, code: room.code });
  });

  socket.on('room:leave', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) {
      ack?.({ ok: true });
      return;
    }
    const room = rooms.get(meta.roomCode);
    socketMeta.delete(socket.id);
    socket.leave(meta.roomCode);
    if (room) {
      removePlayer(room, meta.playerId);
      if (!cleanupRoomIfEmpty(room)) {
        emitRoomState(room);
      }
    }
    ack?.({ ok: true });
  });

  socket.on('room:add_bot', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    if (room.hostId !== meta.playerId) return ack?.({ ok: false, error: 'Only host can add bots' });

    const usedNames = new Set(room.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot #${room.players.length}`;
    const botId = `bot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const res = addPlayer(room, { id: botId, name: botName, isBot: true });
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('room:remove_player', ({ targetPlayerId }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    if (room.hostId !== meta.playerId) return ack?.({ ok: false, error: 'Only host can remove players' });
    if (targetPlayerId === meta.playerId) return ack?.({ ok: false, error: 'Cannot kick yourself' });

    removePlayer(room, targetPlayerId);
    for (const [sockId, sMeta] of socketMeta.entries()) {
      if (sMeta.roomCode === room.code && sMeta.playerId === targetPlayerId) {
        io.sockets.sockets.get(sockId)?.emit('room:kicked');
        socketMeta.delete(sockId);
      }
    }
    if (!cleanupRoomIfEmpty(room)) {
      emitRoomState(room);
    }
    ack?.({ ok: true });
  });

  socket.on('room:settings', ({ settings }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = updateSettings(room, meta.playerId, settings);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  // Synchronized Table Music DJ controls
  socket.on('music:set', ({ url, title }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = setTableMusic(room, meta.playerId, { url, title });
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    io.to(room.code).emit('room:music', room.music);
    ack?.({ ok: true });
  });

  socket.on('music:control', ({ action, positionSec }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = controlTableMusic(room, meta.playerId, { action, positionSec });
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    io.to(room.code).emit('room:music', room.music);
    ack?.({ ok: true });
  });

  socket.on('game:start', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = startGame(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:initial_peek', ({ cardIndex }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = initialPeekCard(room, meta.playerId, cardIndex);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:finish_initial_peek', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = finishInitialPeek(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:draw_deck', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = drawDeck(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:draw_discard_swap', ({ handIndex }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = drawDiscardAndSwap(room, meta.playerId, handIndex);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:discard_drawn', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = discardDrawnCard(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:swap_drawn', ({ handIndices }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = swapDrawnWithHand(room, meta.playerId, handIndices);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true, matched: res.matched });
  });

  socket.on('game:throw_match', ({ cardId }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = throwMatchCard(room, meta.playerId, cardId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true, matched: res.matched });
  });

  socket.on('game:resolve_peek', ({ handIndex }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = resolvePeek(room, meta.playerId, handIndex);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:resolve_spy', ({ targetPlayerId, targetIndex }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = resolveSpy(room, meta.playerId, targetPlayerId, targetIndex);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:dismiss_reveal', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = dismissPeekReveal(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:resolve_swap', ({ myIndex, targetPlayerId, targetIndex }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = resolveSwap(room, meta.playerId, myIndex, targetPlayerId, targetIndex);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:call_cabo', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = callCabo(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:ready_next_round', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = readyNextRound(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('game:play_again', (_payload, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return ack?.({ ok: false, error: 'Room not found' });
    const res = playAgain(room, meta.playerId);
    if (!res.ok) return ack?.({ ok: false, error: res.error });
    emitRoomState(room);
    ack?.({ ok: true });
  });

  socket.on('room:chat', ({ text }, ack) => {
    const meta = socketMeta.get(socket.id);
    const room = meta && rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    const clean = String(text || '').trim().slice(0, 140);
    if (!clean) return;
    io.to(room.code).emit('room:chat_msg', {
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      playerId: player.id,
      playerName: player.name,
      text: clean,
      timestamp: Date.now(),
    });
    ack?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    socketMeta.delete(socket.id);
    const room = rooms.get(meta.roomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === meta.playerId);
    if (player) {
      const hasOtherSocket = [...socketMeta.values()].some(
        (m) => m.roomCode === room.code && m.playerId === meta.playerId
      );
      if (!hasOtherSocket) {
        player.connected = false;
        emitRoomState(room);
        setTimeout(() => {
          const r = rooms.get(room.code);
          if (r && r.players.every((p) => p.isBot || !p.connected)) {
            clearBotTimer(r.code);
            rooms.delete(r.code);
          }
        }, 120000);
      }
    }
  });
});

if (fs.existsSync(DIST_DIR)) {
  app.get('*', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Cabo multiplayer server listening on http://localhost:${PORT}`);
});
