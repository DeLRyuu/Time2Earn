import React, { useState, useMemo, useRef, useEffect } from 'react';
import type { WheelPrize } from '../../types/wheel';
import type { AuthUser } from '../../types/auth';
import { pickWeightedWheelPrize, claimDailySpinPrize } from '../../services/wheelService';
import wheelSpinSfx from '../../assets/sfx/wheel-spin.mp3';
import wheelWinSfx from '../../assets/sfx/wheel-win.mp3';
import './SpinWheelModal.css';

interface SpinWheelModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser;
  prizes: WheelPrize[];
  onClaimed?: () => Promise<void> | void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

const CONFETTI_COLORS = ['#FFC93C', '#36D9A0', '#5CC8FF', '#B39CFF', '#FF5A5F'];

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: `${(i * 37) % 100}%`,
  delay: `${(i % 7) * 0.06}s`,
  dur: `${1.8 + (i % 5) * 0.25}s`,
  rot: `${(i % 2 === 0 ? 1 : -1) * (360 + (i % 4) * 180)}deg`,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
}));

export const SpinWheelModal: React.FC<SpinWheelModalProps> = ({
  isOpen,
  onClose,
  user,
  prizes,
  onClaimed,
}) => {
  const activePrizes = useMemo(() => prizes.filter((p) => p.isActive), [prizes]);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonPrize, setWonPrize] = useState<WheelPrize | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const spinAudioRef = useRef<HTMLAudioElement | null>(null);
  const winAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const spinAudio = spinAudioRef.current;
    const winAudio = winAudioRef.current;
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (spinAudio) spinAudio.pause();
      if (winAudio) winAudio.pause();
    };
  }, []);

  if (!isOpen || activePrizes.length === 0) return null;

  const sliceAngle = 360 / activePrizes.length;

  const handleSpin = () => {
    if (spinning || wonPrize) return;
    setErrorMsg(null);
    const chosen = pickWeightedWheelPrize(activePrizes);
    if (!chosen) return;

    const chosenIdx = activePrizes.findIndex((p) => p.id === chosen.id);
    const centerAngle = chosenIdx * sliceAngle + sliceAngle / 2;
    const startRotation = rotation;
    const baseTurns = Math.ceil(startRotation / 360) * 360;
    const targetRotation = baseTurns + 360 * 6 + (360 - centerAngle);
    const durationMs = 4200;
    const startTime = performance.now();

    setSpinning(true);

    try {
      if (!spinAudioRef.current) {
        spinAudioRef.current = new Audio(wheelSpinSfx);
        spinAudioRef.current.loop = true;
      }
      if (!winAudioRef.current) {
        winAudioRef.current = new Audio(wheelWinSfx);
        winAudioRef.current.load();
      }
      spinAudioRef.current.currentTime = 0;
      void spinAudioRef.current.play();
    } catch {
      // ignore autoplay blocks
    }

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startRotation + (targetRotation - startRotation) * eased;
      setRotation(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        if (spinAudioRef.current) {
          spinAudioRef.current.pause();
          spinAudioRef.current.currentTime = 0;
        }
        try {
          if (!winAudioRef.current) {
            winAudioRef.current = new Audio(wheelWinSfx);
          }
          winAudioRef.current.currentTime = 0;
          void winAudioRef.current.play();
        } catch {
          // ignore
        }
        void (async () => {
          try {
            await claimDailySpinPrize(user, chosen);
            setWonPrize(chosen);
            if (onClaimed) await onClaimed();
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to claim spin reward.');
          } finally {
            setSpinning(false);
          }
        })();
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="wheel-overlay" onClick={spinning ? undefined : onClose}>
      <div className="wheel-modal" onClick={(e) => e.stopPropagation()}>
        {wonPrize && wonPrize.type !== 'none' && (
          <div className="wheel-confetti" aria-hidden="true">
            {CONFETTI_PIECES.map((c) => (
              <span
                key={c.id}
                className="wheel-confetti-piece"
                style={{
                  left: c.left,
                  background: c.color,
                  animationDelay: c.delay,
                  ['--dur' as string]: c.dur,
                  ['--rot' as string]: c.rot,
                }}
              />
            ))}
          </div>
        )}
        <div>
          <h2>Daily Streak Spin</h2>
          <p className="m">Spin the wheel for your daily login perk.</p>
        </div>

        <div className="wheel-stage">
          <div className="wheel-pointer" />
          <div
            className="wheel-rotor"
            style={{ transform: `rotate(${rotation}deg)` }}
          >
            <svg viewBox="0 0 200 200" className="wheel-svg">
            {activePrizes.map((prize, idx) => {
              const start = idx * sliceAngle;
              const end = start + sliceAngle;
              const mid = start + sliceAngle / 2;
              const textPos = polarToCartesian(100, 100, 62, mid);

              return (
                <g key={prize.id}>
                  <path
                    d={describeSlice(100, 100, 98, start, end)}
                    fill={prize.color || '#FFC93C'}
                    stroke="#070920"
                    strokeWidth="2"
                  />
                  <text
                    x={textPos.x}
                    y={textPos.y}
                    fill="#14173A"
                    fontSize="8.5"
                    fontWeight="900"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${mid}, ${textPos.x}, ${textPos.y})`}
                  >
                    {prize.label.slice(0, 14)}
                  </text>
                </g>
              );
            })}
            <circle cx="100" cy="100" r="14" fill="#1E2358" stroke="#070920" strokeWidth="3" />
            </svg>
          </div>
        </div>

        {wonPrize && (
          <div className="wheel-result">
            <div style={{ fontFamily: 'Lilita One, Impact, sans-serif', fontSize: '22px', color: 'var(--y)' }}>
              {wonPrize.type === 'none' ? 'Better luck tomorrow!' : `You won: ${wonPrize.label}!`}
            </div>
            {(wonPrize.type === 'playtime' || wonPrize.type === 'reward') && (
              <p className="m" style={{ fontSize: '13px', marginTop: '4px' }}>
                Sent to staff counter for fulfillment.
              </p>
            )}
          </div>
        )}

        {errorMsg && (
          <p style={{ color: 'var(--r)', fontWeight: 700, fontSize: '14px' }}>{errorMsg}</p>
        )}

        <div style={{ display: 'flex', gap: '10px', width: '100%', justifyContent: 'center' }}>
          {!wonPrize ? (
            <>
              <button
                type="button"
                className="btn"
                style={{ background: 'var(--panel2)', color: 'var(--ink)' }}
                onClick={onClose}
                disabled={spinning}
              >
                Later
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: 'var(--y)' }}
                onClick={handleSpin}
                disabled={spinning}
              >
                {spinning ? 'Spinning...' : 'Spin now'}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn"
              style={{ background: 'var(--g)' }}
              onClick={onClose}
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
