import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Player, browserAudio, type PlayerState } from '../audio/player.ts';
import type { Piece } from '../score/library.ts';
import type { Part } from '../score/model.ts';

const player = new Player(browserAudio);
const subscribe = (onChange: () => void): (() => void) => player.subscribe(onChange);
const snapshot = (): PlayerState => player.state;

const VOICE_TONES: Readonly<Record<string, string>> = { soprano: 's', alto: 'a', tenor: 't', bass: 'b' };

export function PiecePage({ piece }: { piece: Piece }) {
  const { score } = piece;
  const state = useSyncExternalStore(subscribe, snapshot);
  const position = usePosition(state);
  const playing = state.kind === 'playing' ? state : undefined;

  useEffect(() => () => player.stop(), []);

  return (
    <main className="screen">
      <header className="brand">Partbook</header>

      <section className="piece">
        <p className="eyebrow">{[score.composer, piece.source].filter(Boolean).join(' · ')}</p>
        <h1>{score.title}</h1>
        <p className="meta">
          {score.parts.length} parts · {clock(score.durationSeconds)}
        </p>
      </section>

      <p className="prompt">{playing ? 'Playing your part' : 'Tap your part'}</p>

      <ul className="parts">
        {score.parts.map((part) => (
          <li key={part.id}>
            <PartButton
              part={part}
              active={playing?.focus === part.id}
              progress={playing?.focus === part.id ? position / playing.durationSeconds : 0}
              elapsed={playing?.focus === part.id ? position : 0}
              onPlay={() => player.play({ parts: score.parts, focus: part.id })}
            />
          </li>
        ))}
      </ul>

      <div className={`dock${playing ? ' dock--on' : ''}`}>
        <button type="button" className="stop" onClick={() => player.stop()} disabled={!playing} aria-hidden={!playing} tabIndex={playing ? 0 : -1}>
          <span className="stop__icon" aria-hidden="true" />
          Stop
        </button>
      </div>
    </main>
  );
}

function PartButton({ part, active, progress, elapsed, onPlay }: { part: Part; active: boolean; progress: number; elapsed: number; onPlay: () => void }) {
  const tone = VOICE_TONES[part.name.toLowerCase()] ?? 'x';
  return (
    <button
      type="button"
      className={`part part--${tone}${active ? ' part--active' : ''}`}
      style={{ '--progress': String(progress) } as CSSProperties}
      aria-pressed={active}
      onClick={onPlay}
    >
      <span className="part__fill" aria-hidden="true" />
      <span className="part__name">{part.name}</span>
      <span className="part__side">
        {active ? <span className="part__time">{clock(elapsed)}</span> : null}
        <span className={active ? 'part__eq' : 'part__play'} aria-hidden="true">
          {active ? (
            <>
              <i />
              <i />
              <i />
            </>
          ) : null}
        </span>
      </span>
    </button>
  );
}

function usePosition(state: PlayerState): number {
  const [position, setPosition] = useState(0);
  useEffect(() => {
    if (state.kind !== 'playing') {
      setPosition(0);
      return;
    }
    let frame = requestAnimationFrame(function tick() {
      setPosition(player.position);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [state]);
  return position;
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
