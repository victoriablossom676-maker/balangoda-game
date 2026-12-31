import { useEffect, useRef } from 'react';
import { useGame, BUILD_STAMP } from './store';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const joyRef = useRef<HTMLDivElement>(null);
  const { started, fps, quality, mapMode, set } = useGame();

  useEffect(() => {
    if (!canvasRef.current) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    // lazy-load the Babylon engine chunk so the menu appears instantly
    import('./game/createScene').then((m) => {
      if (!cancelled && canvasRef.current) dispose = m.createGame(canvasRef.current);
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);

  const joyMove = (e: React.TouchEvent) => {
    const el = joyRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const t = e.touches[0];
    const x = Math.max(-1, Math.min(1, ((t.clientX - r.left) / r.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((t.clientY - r.top) / r.height) * 2 - 1));
    (window as unknown as { __joy: { x: number; y: number } }).__joy = { x, y };
  };
  const joyEnd = () => { (window as unknown as { __joy: { x: number; y: number } }).__joy = { x: 0, y: 0 }; };

  return (
    <div className="wrap">
      <canvas ref={canvasRef} className="game" />
      {started && (
        <>
          <div className="hud top-left">
            <div className="title">බලංගොඩ</div>
            <div className="sub">Balangoda Bus Stand Area</div>
          </div>
          <div className="hud top-right">
            <span>{fps} FPS</span>
            <button onClick={() => set({ mapMode: !mapMode })}>{mapMode ? '🚶 WALK' : '🗺️ MAP'}</button>
            <button onClick={() => set({ quality: quality === 'ultra' ? 'smooth' : 'ultra' })}>
              {quality === 'ultra' ? 'ULTRA' : 'SMOOTH'}
            </button>
          </div>
          <div className="crosshair" />
          <div className="hud bottom-center">WASD ඇවිදින්න • Mouse බලන්න • Shift දුවන්න</div>
          <div ref={joyRef} className="joystick" onTouchMove={joyMove} onTouchEnd={joyEnd} onTouchStart={joyMove}>
            <div className="joy-knob" />
          </div>
        </>
      )}
      {!started && (
        <div className="menu">
          <div className="menu-card">
            <div className="menu-kicker">BALANGODA GAME</div>
            <h1>බලංගොඩ</h1>
            <p>බළන්ගොඩ බස් නැවතුම ළඟින් පටන් ගන්නවා.
               ඇත්ත තැන 360 Street View එකෙන් analyze කරලා හදපු Step 1 එක.</p>
            <button className="play" onClick={() => set({ started: true })}>▶ PLAY</button>
            <div className="stamp">{BUILD_STAMP}</div>
          </div>
        </div>
      )}
    </div>
  );
}
