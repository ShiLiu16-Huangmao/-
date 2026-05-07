// ─── API: WebSocket handler ───

import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import type { AppEventBus } from '../../core/event-bus.js';
import type { WsClientMessage, WsServerMessage } from '../../../shared/types/api.js';
import { createLogger } from '../../../shared/utils/index.js';
import { WS } from '../../../shared/constants/index.js';
import { v4 as uuid } from 'uuid';

const log = createLogger('ws');

interface ClientSession {
  id: string;
  ws: WebSocket;
  connectedAt: number;
}

export function createWsHandler(server: Server, eventBus: AppEventBus): WebSocketServer {
  const wss = new WebSocketServer({ server, path: WS.PATH });
  const clients = new Map<string, ClientSession>();

  // Broadcast state changes to all connected clients
  eventBus.on('broadcast:stateChanged', ({ state }) => {
    broadcast({ type: 'state', state });
  });

  eventBus.on('broadcast:segmentStart', ({ segment }) => {
    broadcast({
      type: 'segmentStart',
      segment: {
        type: segment.type,
        title: segment.track?.title ?? segment.script?.text.slice(0, 50) ?? '',
        artist: segment.track?.artist,
        durationMs: segment.durationMs,
      },
    });
  });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      id: uuid(),
      ws,
      connectedAt: Date.now(),
    };
    clients.set(session.id, session);
    log.info(`Client connected: ${session.id} (total: ${clients.size})`);

    // Send welcome
    send(session, { type: 'connected', sessionId: session.id });

    // Heartbeat
    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }, WS.HEARTBEAT_INTERVAL_MS);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as WsClientMessage;
        handleClientMessage(session, msg, eventBus);
      } catch (err) {
        log.error(`Invalid message: ${err}`);
        send(session, { type: 'error', message: 'Invalid message format' });
      }
    });

    ws.on('close', () => {
      clearInterval(heartbeat);
      clients.delete(session.id);
      log.info(`Client disconnected: ${session.id} (total: ${clients.size})`);
    });

    ws.on('error', (err) => {
      log.error(`WebSocket error (${session.id}): ${err.message}`);
    });
  });

  log.info(`WebSocket server on path: ${WS.PATH}`);
  return wss;
}

function handleClientMessage(
  session: ClientSession,
  msg: WsClientMessage,
  eventBus: AppEventBus,
): void {
  switch (msg.type) {
    case 'ping':
      send(session, { type: 'pong' });
      break;
    case 'skip':
      eventBus.emit('user:skip', {});
      break;
    case 'like':
      eventBus.emit('user:like', { trackId: msg.trackId });
      break;
    case 'dislike':
      eventBus.emit('user:dislike', { trackId: msg.trackId });
      break;
    case 'chat':
      eventBus.emit('user:message', { text: msg.text });
      break;
    case 'requestGenre':
      eventBus.emit('user:requestGenre', { genre: msg.genre });
      break;
    case 'requestMood':
      eventBus.emit('user:requestMood', { mood: msg.mood });
      break;
    case 'preferences':
      eventBus.emit('user:preferencesUpdated', { preferences: msg.preferences });
      break;
    default:
      log.warn(`Unknown message type: ${(msg as { type: string }).type}`);
  }
}

function send(session: ClientSession, message: WsServerMessage): void {
  if (session.ws.readyState === WebSocket.OPEN) {
    session.ws.send(JSON.stringify(message));
  }
}

function broadcast(message: WsServerMessage): void {
  const data = JSON.stringify(message);
  for (const client of clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(data);
    }
  }
}
