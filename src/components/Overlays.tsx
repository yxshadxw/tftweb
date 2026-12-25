import { ITEMS } from '../game/data';
import { useEffect, useState } from 'react';
import { Camera, Layers, Maximize2, Minimize2, RotateCw, Smartphone, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { TACTICIAN_AVATAR } from '../game/data';
import type { AugmentDef, GameHudSnapshot } from '../game/types';
import { ItemTip } from './UnitPanel';

export function FullscreenButton({ className = '', label = false }: { className?: string; label?: boolean }) {
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggle = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
      return;
    }
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (el.requestFullscreen) {
      const req = el.requestFullscreen();
      if (req && typeof req.catch === 'function') void req.catch(() => {});
    } else {
      el.webkitRequestFullscreen?.();
    }
  };
  return (
    <button
      type="button"
      data-testid="fullscreen-btn"
      onClick={(e) => {
        e.currentTarget.blur();
        toggle();
      }}
      aria-label={isFs ? '전체화면 종료' : '전체화면'}
      title={isFs ? '전체화면 종료' : '전체화면'}
      className={className}
    >
      {isFs ? (
        <Minimize2 className="w-3.5 h-3.5 text-[#c8aa6e]" />
      ) : (
        <Maximize2 className="w-3.5 h-3.5 text-[#c8aa6e]" />
      )}
      {label && (isFs ? '창 모드' : '전체화면')}
    </button>
  );
}

interface CarouselOverlayProps {
  hud: GameHudSnapshot;
  onPickCarousel: (offerId: string) => void;
}

export function CarouselOverlay({ hud }: CarouselOverlayProps) {
  const waiting = hud.carouselReleaseIn > 0;
  return (
    <div className="carousel-note" data-testid="carousel-order-status">
      {hud.carouselOrderText ?? (waiting ? `${Math.ceil(hud.carouselReleaseIn)}초 후 출전` : '챔피언을 선택하세요')}
    </div>
  );
}

interface AugmentModalProps {
  hud: GameHudSnapshot;
  onChooseAugment: (augmentId: string) => void;
  onRerollAugment?: (slotIndex?: number) => void;
}

/** Stage-speaker frame around an augment card; drawn here, tinted by tier. */
function AugmentFrame({ tier }: { tier: AugmentDef['tier'] }) {
  const id = `aug-${tier}`;
  const [hi, mid, lo, glow] = tier === 'prismatic'
    ? ['#f3ecff', '#a78bf0', '#3a2a86', '#8f6cff']
    : tier === 'gold'
      ? ['#fff0c0', '#d9a544', '#5e3f12', '#ffc44d']
      : ['#f4f8fb', '#9fb0bd', '#3d4a55', '#b8cbd8'];
  const speaker = (x: number, y: number, r: number) => (
    <g key={`${x}_${y}`}>
      <circle cx={x} cy={y} r={r} fill="#0a0818" stroke={hi} strokeWidth="1.600" />
      <circle cx={x} cy={y} r={r * 0.62} fill="none" stroke={glow} strokeWidth="2.200" />
      <circle cx={x} cy={y} r={r * 0.24} fill={hi} />
    </g>
  );
  const half = (
    <>
      <path d="M4 66L20 48 34 18 44 10l6 30-4 46-2 48-24-4L2 112z" fill={`url(#${id})`} stroke={hi} strokeWidth="1" />
      <path d="M34 18l10-8 6 30-8 20zM2 112l18 18 24 4-10-22z" fill={tier === 'prismatic' ? `url(#${id}-rainbow)` : hi} opacity="0.75" />
      <path d="M12 232l14-8 4 60 8 28 34 14-6 10-36-8-22-24z" fill={`url(#${id})`} stroke={hi} strokeWidth="1" />
      <path d="M50 330l50 10v8l-44-6z" fill={hi} opacity="0.7" />
      {speaker(24, 84, 15)}
      {speaker(18, 266, 7)}
      {speaker(24, 304, 8)}
    </>
  );
  return (
    <svg viewBox="0 0 230 356" className="aug-frame" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={hi} /><stop offset="0.45" stopColor={mid} /><stop offset="1" stopColor={lo} /></linearGradient>
        <linearGradient id={`${id}-rainbow`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9ff6ff" /><stop offset="0.4" stopColor="#d9b8ff" /><stop offset="0.7" stopColor="#ffd3a8" /><stop offset="1" stopColor="#ff9fe0" /></linearGradient>
        <pattern id={`${id}-dots`} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.500" cy="2.500" r="1" fill={glow} opacity="0.35" /></pattern>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="0.55" stopColor="#000" /></linearGradient>
        <mask id={`${id}-mask`}><rect width="230" height="356" fill={`url(#${id}-fade)`} /></mask>
      </defs>
      <path d="M22 326V74Q30 18 115 14Q200 18 208 74V326Q200 344 115 344Q30 344 22 326z" fill="#080614" stroke={mid} strokeWidth="3" />
      <path d="M22 326V74Q30 18 115 14Q200 18 208 74V326Q200 344 115 344Q30 344 22 326z" fill={`url(#${id}-dots)`} mask={`url(#${id}-mask)`} />
      <path d="M44 34Q115 -12 186 34" fill="none" stroke={glow} strokeWidth="2.500" strokeDasharray="1 5" strokeLinecap="round" />
      <path d="M52 40Q115 4 178 40" fill="none" stroke={mid} strokeWidth="6" />
      <g>{half}</g>
      <g transform="translate(230 0) scale(-1 1)">{half}</g>
    </svg>
  );
}

export function AugmentModal({ hud, onChooseAugment, onRerollAugment }: AugmentModalProps) {
  // The blue button folds the cards away to look at the board.
  const [folded, setFolded] = useState(false);
  const fold = (
    <button type="button" className="fold-btn" onClick={() => setFolded((v) => !v)} aria-pressed={folded} title={folded ? '증강 보기' : '전장 보기'} aria-label={folded ? '증강 보기' : '전장 보기'}>
      <Layers size="1.600em" />
    </button>
  );
  if (folded) return <div className="aug-layer folded">{fold}</div>;
  return (
    <div className={`aug-layer ${hud.augmentChoices[0]?.tier ?? ''}`} data-testid="augment-modal">
      <h2 className="phase-plate teal still"><b>하나 선택</b></h2>
      <div className="aug-cards">
        {hud.augmentChoices.map((aug, i) => {
          const rerolls = hud.augmentSlotRerolls?.[i] ?? 0;
          const [main, ...rest] = aug.desc.split('\n\n');
          return (
            <div key={`${i}-${aug.id}`} className={`aug-slot ${aug.tier}`}>
              <button type="button" className="aug-card" onClick={() => onChooseAugment(aug.id)} aria-label={`${aug.name} 증강 선택`}>
                <AugmentFrame tier={aug.tier} />
                <span className="aug-icon">{aug.iconUrl ? <img src={aug.iconUrl} alt="" referrerPolicy="no-referrer" /> : '✦'}</span>
                <span className="aug-text">
                  <b>{aug.name}</b>
                  <span>{main}</span>
                  {rest.length > 0 && <i>{rest.join('\n\n')}</i>}
                </span>
              </button>
              {onRerollAugment && (
                <button type="button" className="aug-reroll" data-testid={`augment-reroll-slot-${i}`} disabled={rerolls <= 0} onClick={() => onRerollAugment(i)} title={`새로고침 ${rerolls}회 남음`} aria-label="이 증강 새로고침">
                  <RotateCw size="1.500em" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {onRerollAugment && hud.augmentRerolls > 0 && (
        <button type="button" data-testid="augment-reroll-btn" className="tip-button" onClick={() => onRerollAugment(undefined)}>전체 새로고침 ({hud.augmentRerolls})</button>
      )}
      {fold}
    </div>
  );
}

interface PauseModalProps {
  muted: boolean;
  highQuality: boolean;
  cameraLabel: string;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onCycleCamera: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  muted,
  highQuality,
  cameraLabel,
  onToggleMute,
  onToggleQuality,
  onCycleCamera,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#070706]/75 safe-pad">
      <div className="tft-frame w-full max-w-sm my-auto p-4 sm:p-6 flex flex-col gap-2.5 sm:gap-3 text-center">
        <h2 className="text-lg sm:text-xl font-bold text-[#f4e8ce]">설정</h2>
        <div className="grid grid-cols-4 gap-1.5">
          <button type="button" onClick={onToggleMute} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? '음소거 해제' : '음소거'}
          </button>
          <button type="button" onClick={onToggleQuality} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            <Sparkles className="w-4 h-4" />
            그래픽 {highQuality ? '높음' : '낮음'}
          </button>
          <button type="button" onClick={onCycleCamera} className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer">
            <Camera className="w-4 h-4" />
            시점 {cameraLabel}
          </button>
          <FullscreenButton label className="tft-frame flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-[#ded2b5] cursor-pointer" />
        </div>
        <button type="button" onClick={onResume} className="tft-btn-primary py-2.5 text-sm font-bold cursor-pointer">
          계속하기
        </button>
        <button type="button" onClick={onRestart} className="tft-btn-gold py-2.5 text-sm font-bold cursor-pointer">
          새 게임 시작
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="py-2 text-xs text-[#9aa8b8] hover:text-white cursor-pointer"
        >
          로비로 돌아가기
        </button>
        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] text-[#9eb0c2]">
          <span><kbd className="font-num px-1 bg-black/50 border border-white/20 rounded-[2px] text-[#f0d797]">F</kbd> 경험치</span>
          <span><kbd className="font-num px-1 bg-black/50 border border-white/20 rounded-[2px] text-[#f0d797]">D</kbd> 새로고침</span>
          <span><kbd className="font-num px-1 bg-black/50 border border-white/20 rounded-[2px] text-[#f0d797]">W</kbd> 배치/이동</span>
          <span><kbd className="font-num px-1 bg-black/50 border border-white/20 rounded-[2px] text-[#f0d797]">E</kbd> 판매</span>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: GameHudSnapshot;
  onRestart: () => void;
}

/** Night sky with the last four Tacticians on their floating islands. */
export function GameOverModal({ hud, onRestart }: GameOverModalProps) {
  const eg = hud.endGame;
  if (!eg) return null;
  const top = hud.standings.filter((s) => s.placement <= 4).sort((a, b) => a.placement - b.placement);
  const face = (id: string, human: boolean) => (human ? TACTICIAN_AVATAR : hud.players.find((p) => p.id === id)?.avatarUrl);
  return (
    <div className="end-screen" data-testid="game-over">
      <h2 className="phase-plate teal still big" data-testid={eg.top4 ? 'gameover-top4' : undefined}><b>{eg.victory ? '1위' : eg.top4 ? 'TOP 4' : `${eg.placement}위`}</b></h2>
      <div className="islands">
        {top.map((s) => (
          <div key={s.id} className={`island ${s.isHuman ? 'self' : ''}`}>
            <span className="island-face">{face(s.id, s.isHuman) ? <img src={face(s.id, s.isHuman)} alt="" referrerPolicy="no-referrer" /> : s.name.slice(0, 1)}</span>
            <svg viewBox="0 0 140 90" aria-hidden>
              <path d="M4 30L34 6l70-2 32 22-8 26-28 12-14 24-34-8-20-22-22-4z" fill="#4a2c4d" />
              <path d="M4 30L34 6l70-2 32 22-20 18-66 6z" fill="#6d5a34" stroke="#a98a4a" strokeWidth="2" />
              <path d="M24 30l24-14 44-2 22 12-20 10-46 4z" fill="#8a7a3c" />
            </svg>
            <b>{s.name}</b>
          </div>
        ))}
      </div>
      <div className="end-table" data-testid="final-standings">
        {hud.standings.map((s) => (
          <div key={`${s.placement}-${s.id}`} data-testid={`standing-${s.placement}`} className={s.isHuman ? 'self' : ''}>
            <b>{s.placement}</b>
            {face(s.id, s.isHuman) && <img src={face(s.id, s.isHuman)} alt="" referrerPolicy="no-referrer" />}
            <span>{s.name}</span>
            <em>{s.hp}</em>
          </div>
        ))}
      </div>
      <p>{eg.stageLabel} 도달 · {eg.roundsPlayed}라운드 중 {eg.roundsWon}승 · 3성 {eg.threeStarCount}명</p>
      <button type="button" data-start="true" onClick={onRestart} className="tip-button">다시 하기</button>
    </div>
  );
}

export function RotateHint() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="rotate-hint fixed inset-0 z-[100] flex-col items-center justify-center gap-3 bg-[#050505]/92 px-6 text-center backdrop-blur-sm">
      <Smartphone className="w-12 h-12 text-[#c8aa6e] rotate-90" />
      <div className="text-base font-bold text-[#f4e8ce]">가로 모드를 권장합니다</div>
      <div className="text-xs text-[#9eb0c2] leading-relaxed">
        휴대폰을 가로로 돌리면 전장과 상점이 한 화면에 맞게 표시됩니다.
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="mt-2 px-4 py-2 text-xs font-bold rounded-sm border border-[#c8aa6e]/70 bg-[#182433] text-[#f4e8ce] active:scale-95 cursor-pointer"
      >
        세로로 계속하기
      </button>
    </div>
  );
}

/** Item choice in the shop's place: one card per item under a gold frame. */
export function AnvilModal({ choices, onChoose }: { choices: string[]; onChoose: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="choose-panel" data-testid="anvil">
      {hover && <div className="unit-tip shop-tip"><ItemTip id={hover} /></div>}
      <header><b>하나 선택</b></header>
      <div>
        {choices.map((id) => (
          <button key={id} type="button" onClick={() => onChoose(id)} onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(id)} onPointerLeave={() => setHover(null)}>
            {ITEMS[id]?.iconUrl && <img src={ITEMS[id].iconUrl} alt="" referrerPolicy="no-referrer" />}
            <b>{ITEMS[id]?.name ?? id}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
