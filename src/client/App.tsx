import React from 'react';
import { Player } from './components/player/Player.js';
import { useBroadcastStore } from './stores/broadcast.js';
import { useWebSocket } from './hooks/useWebSocket.js';

export function App() {
  const state = useBroadcastStore((s) => s.state);
  useWebSocket();

  return (
    <div className="app">
      <header className="app-header">
        <h1>AI Radio</h1>
        <span className="status-badge">{state?.status ?? 'connecting'}</span>
      </header>
      <main className="app-main">
        <Player />
        {/* Additional panels (weather, schedule, preferences) added in later phases */}
      </main>
    </div>
  );
}
