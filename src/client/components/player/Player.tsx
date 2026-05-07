import React from 'react';
import { useBroadcastStore } from '../../stores/broadcast.js';
import { sendWsMessage } from '../../services/websocket.js';
import './Player.css';

export function Player() {
  const state = useBroadcastStore((s) => s.state);
  const currentSegment = state?.currentSegment;

  return (
    <div className="player">
      <div className="player-artwork">
        {currentSegment?.track?.coverUrl ? (
          <img src={currentSegment.track.coverUrl} alt="" className="cover" />
        ) : (
          <div className="cover-placeholder">
            <span className="wave-icon">♪</span>
          </div>
        )}
      </div>

      <div className="player-info">
        <h2 className="track-title">
          {currentSegment?.track?.title ?? 'AI Radio'}
        </h2>
        <p className="track-artist">
          {currentSegment?.track?.artist ?? currentSegment?.script?.text.slice(0, 60) ?? '随时陪伴'}
        </p>
      </div>

      <div className="player-controls">
        <button
          className="ctrl-btn"
          onClick={() => sendWsMessage({ type: state?.status === 'playing' ? 'skip' : 'skip' })}
          title={state?.status === 'playing' ? 'Skip' : 'Next'}
        >
          ⏭
        </button>
      </div>

      <div className="player-status">
        <span className={`dot ${state?.status === 'playing' ? 'active' : ''}`} />
        <span>{state?.status ?? 'connecting...'}</span>
      </div>
    </div>
  );
}
