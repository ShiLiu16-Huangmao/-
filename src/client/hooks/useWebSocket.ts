import { useEffect } from 'react';
import { connectWebSocket, disconnectWebSocket } from '../services/websocket.js';

export function useWebSocket() {
  useEffect(() => {
    connectWebSocket();
    return () => disconnectWebSocket();
  }, []);
}
