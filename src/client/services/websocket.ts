import type { WsClientMessage, WsServerMessage } from '../../shared/types/api.js';
import { useBroadcastStore } from '../stores/broadcast.js';
import { WS } from '../../shared/constants/index.js';

let ws: WebSocket | null = null;
let reconnectAttempts = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

export function connectWebSocket(): void {
  if (ws?.readyState === WebSocket.OPEN) return;

  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const url = `${protocol}//${location.host}${WS.PATH}`;

  ws = new WebSocket(url);

  ws.onopen = () => {
    reconnectAttempts = 0;
    useBroadcastStore.getState().setConnected(true);
    useBroadcastStore.getState().setError(null);
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data) as WsServerMessage;
      handleServerMessage(msg);
    } catch {
      // Ignore parse errors
    }
  };

  ws.onclose = () => {
    useBroadcastStore.getState().setConnected(false);
    scheduleReconnect();
  };

  ws.onerror = () => {
    useBroadcastStore.getState().setError('Connection error');
  };
}

export function sendWsMessage(msg: WsClientMessage): void {
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function disconnectWebSocket(): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  ws?.close();
  ws = null;
}

function scheduleReconnect(): void {
  if (reconnectAttempts >= WS.MAX_RECONNECT_ATTEMPTS) {
    useBroadcastStore.getState().setError('Unable to connect');
    return;
  }
  reconnectAttempts++;
  reconnectTimer = setTimeout(connectWebSocket, WS.RECONNECT_INTERVAL_MS);
}

function handleServerMessage(msg: WsServerMessage): void {
  const store = useBroadcastStore.getState();

  switch (msg.type) {
    case 'state':
      store.setState(msg.state);
      break;
    case 'segmentStart':
      // Handled via state updates
      break;
    case 'chatReply':
      // Future: show in chat panel
      break;
    case 'error':
      store.setError(msg.message);
      break;
    case 'connected':
      // Session established
      break;
    case 'pong':
      break;
  }
}
