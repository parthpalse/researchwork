import React from 'react';
import { ZEN_LEVEL } from '../lib/kid';

interface HeroAvatarProps {
  avatar: string;
  level: number; // 0-5 forms, 6 = Zen Master
  size?: 'sm' | 'md' | 'xl';
  transforming?: boolean; // play the power-up burst
}

// Aura colours per form (original design: glow, ring, sparks, orbit)
const AURA: Record<number, { glow: string; ring: string }> = {
  1: { glow: '#fde047', ring: '#facc15' },
  2: { glow: '#fb923c', ring: '#f97316' },
  3: { glow: '#facc15', ring: '#38bdf8' },
  4: { glow: '#22d3ee', ring: '#0ea5e9' },
  5: { glow: '#a78bfa', ring: '#6366f1' },
  6: { glow: '#f1f5f9', ring: '#cbd5e1' },
};

const SIZES = {
  sm: { box: 'w-9 h-9', emoji: 'text-xl', spark: 'text-[10px]' },
  md: { box: 'w-24 h-24', emoji: 'text-5xl', spark: 'text-base' },
  xl: { box: 'w-44 h-44', emoji: 'text-8xl', spark: 'text-2xl' },
};

export const HeroAvatar: React.FC<HeroAvatarProps> = ({ avatar, level, size = 'md', transforming = false }) => {
  const s = SIZES[size];
  const aura = AURA[level];
  const zen = level === ZEN_LEVEL;
  const small = size === 'sm';

  return (
    <div className={`relative ${s.box} shrink-0 flex items-center justify-center`} aria-hidden>
      {/* Glow */}
      {aura && (
        <div
          className="absolute -inset-[18%] rounded-full animate-aura"
          style={{ background: `radial-gradient(circle, ${aura.glow} 0%, ${aura.glow}99 35%, transparent 70%)` }}
        />
      )}
      {/* Spinning energy ring from Thunder up (and a calm halo for Zen) */}
      {!small && level >= 3 && (
        <div
          className={`absolute -inset-[8%] rounded-full ${zen ? '' : 'animate-spin-slow'}`}
          style={{
            background: zen
              ? 'transparent'
              : `conic-gradient(from 0deg, transparent 0deg, ${aura.ring} 40deg, transparent 90deg, ${aura.ring} 160deg, transparent 220deg, ${aura.ring} 290deg, transparent 340deg)`,
            border: zen ? `3px solid ${aura.ring}` : undefined,
            WebkitMask: zen ? undefined : 'radial-gradient(circle, transparent 62%, black 64%)',
            mask: zen ? undefined : 'radial-gradient(circle, transparent 62%, black 64%)',
          }}
        />
      )}
      {/* Sparks from Thunder to Cosmic */}
      {!small && level >= 3 && !zen &&
        [
          { top: '-6%', left: '8%', d: '0s' },
          { top: '8%', right: '-8%', d: '0.4s' },
          { bottom: '0%', left: '-8%', d: '0.8s' },
          ...(level >= 4 ? [{ bottom: '-6%', right: '6%', d: '0.6s' }] : []),
        ].map((pos, i) => (
          <span key={i} className={`absolute ${s.spark} animate-twinkle`} style={{ ...pos, animationDelay: pos.d }}>
            ⚡
          </span>
        ))}
      {/* Orbiting stars at Cosmic */}
      {!small && level === 5 && (
        <div className="absolute -inset-[22%] animate-spin-slow">
          {['0%', '50%'].map((top, i) => (
            <span key={i} className={`absolute ${s.spark}`} style={{ top, left: i ? '-4%' : '46%' }}>
              ✨
            </span>
          ))}
        </div>
      )}
      {/* Power-up burst */}
      {transforming && aura && (
        <div className="absolute inset-0 rounded-full animate-burst" style={{ background: `radial-gradient(circle, white, ${aura.glow})` }} />
      )}
      <span className={`relative ${s.emoji} leading-none ${zen ? 'animate-float' : ''} ${transforming ? 'animate-powerup' : ''}`}>{avatar}</span>
    </div>
  );
};
