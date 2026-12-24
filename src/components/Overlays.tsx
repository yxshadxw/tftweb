import { ITEMS } from '../game/data';
import { useEffect, useState } from 'react';
import { Camera, Crown, Maximize2, Minimize2, RotateCcw, Smartphone, Sparkles, Swords, Trophy, Volume2, VolumeX } from 'lucide-react';
import { AUGMENT_CARD_BG_URL, describeAugmentEffects } from '../game/data';
import { GameHudSnapshot } from '../game/types';

export function FullscreenButton({ className = '' }: { className?: string }) {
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
    </button>
  );
}

interface CarouselOverlayProps {
  hud: GameHudSnapshot;
  onPickCarousel: (offerId: string) => void;
}

export function CarouselOverlay({ hud }: CarouselOverlayProps) {
  const remaining = hud.carouselOffers.filter((offer) => !offer.taken).length;
  const waiting = hud.carouselReleaseIn > 0;
  return (
    <div className="fixed inset-x-0 top-9 z-20 pointer-events-none flex flex-col items-center">
      <div
        className="flex flex-col items-center px-8 sm:px-12 py-1.5 text-center"
        style={{
          background:
            'linear-gradient(90deg, rgba(10,9,7,0) 0%, rgba(10,9,7,0.88) 16%, rgba(10,9,7,0.88) 84%, rgba(10,9,7,0) 100%)',
          borderTop: '1px solid rgba(200,170,110,0.45)',
          borderBottom: '1px solid rgba(200,170,110,0.45)',
        }}
      >
        <div className="flex items-center gap-2 text-[13px] font-bold text-[#f7e9c8] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
          <Swords className="w-4 h-4 text-[#c8aa6e]" />
          <span>{hud.stageLabel} 공동 선택</span>
        </div>
        <div className="text-[10px] font-semibold text-[#c8b894] mt-0.5">
          체력이 낮은 순서대로 출전 · 챔피언과 아이템 각각 지급 (챔피언은 대기석, 아이템은 아이템 칸) · 남은 기물 {remaining}개
        </div>
        <div
          data-testid="carousel-order-status"
          className="text-[10px] font-bold mt-0.5"
          style={{ color: waiting ? '#ffd27a' : '#7ff0b0' }}
        >
          {hud.carouselOrderText ?? (waiting ? `${Math.ceil(hud.carouselReleaseIn)}초 후 출전` : '출전 중')}
        </div>
      </div>
    </div>
  );
}

interface AugmentModalProps {
  hud: GameHudSnapshot;
  onChooseAugment: (augmentId: string) => void;
  onRerollAugment?: (slotIndex?: number) => void;
}

export function AugmentModal({ hud, onChooseAugment, onRerollAugment }: AugmentModalProps) {
  const choiceTier = hud.augmentChoices[0]?.tier;
  const choiceTierLabel = choiceTier === 'prismatic' ? '프리즘' : choiceTier === 'gold' ? '골드' : choiceTier === 'silver' ? '실버' : '';
  return (
    <div className="augment-backdrop fixed inset-0 z-[60] overflow-y-auto flex items-start justify-center pointer-events-auto safe-pad">
      <div className="max-w-3xl w-full flex flex-col gap-3 sm:gap-5 items-center py-2 my-auto">
        <div className="text-center">
          <div className="text-[11px] sm:text-xs font-bold tracking-[0.2em] text-[#c9b7ff] uppercase">{hud.stageLabel} · AUGMENT</div>
          <h2 className="font-display text-xl sm:text-3xl font-bold text-[#fff6e4] mt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">Choose One</h2>
          <div className="text-[10px] sm:text-xs text-[#c8b8e8] mt-0.5">{choiceTierLabel} 증강 1개를 선택하세요 (슬롯별 1회 새로고침)</div>
          {onRerollAugment && hud.augmentRerolls > 0 && (
            <button
              type="button"
              data-testid="augment-reroll-btn"
              onClick={() => onRerollAugment(undefined)}
              className="mt-2 px-3 py-1 text-[11px] font-bold bg-[#241a3a] border border-[#8a6fe0] text-[#d9c8ff] hover:brightness-115 cursor-pointer"
            >
              {`전체 새로고침 (보너스 ${hud.augmentRerolls}회)`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 w-full">
          {hud.augmentChoices.map((aug, slotIdx) => {
            const isPrismatic = aug.tier === 'prismatic';
            const slotRerollsLeft = hud.augmentSlotRerolls?.[slotIdx] ?? 0;
            const frameGlow = isPrismatic
              ? '0 0 26px rgba(160, 110, 255, 0.45), 0 0 14px rgba(109, 245, 239, 0.3)'
              : aug.tier === 'gold'
                ? '0 0 18px rgba(240, 196, 86, 0.24)'
                : '0 0 14px rgba(184, 196, 212, 0.16)';
            const effectLines = describeAugmentEffects(aug.effects);
            return (
              <div key={`${slotIdx}-${aug.id}`} className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => onChooseAugment(aug.id)}
                  aria-label={`${aug.name} 증강 선택`}
                  className={`augment-card w-full flex-1 ${isPrismatic ? 'augment-card-prismatic' : aug.tier === 'gold' ? 'augment-card-gold' : 'augment-card-silver'} p-3 sm:p-5 min-h-[150px] sm:min-h-[230px] flex flex-col items-center text-center gap-2 sm:gap-3 hover:-translate-y-1.5 transition-transform cursor-pointer touch-manipulation`}
                style={{
                  boxShadow: frameGlow,
                  backgroundImage: `linear-gradient(rgba(8, 6, 20, 0.42), rgba(8, 6, 20, 0.6)), url(${AUGMENT_CARD_BG_URL})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <div
                  className="augment-icon-frame w-14 h-14 sm:w-20 sm:h-20 flex items-center justify-center text-2xl font-bold overflow-hidden p-0.5"
                  style={{
                    clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                    background: isPrismatic
                      ? 'linear-gradient(135deg, #f4f0ff, #b78cff 30%, #6ff3ff 55%, #ff8ef0 78%, #ffe066)'
                      : aug.color,
                  }}
                >
                  <div
                    className="w-full h-full flex items-center justify-center overflow-hidden bg-[#0a0618]"
                    style={{
                      clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
                    }}
                  >
                    {aug.iconUrl ? (
                      <img src={aug.iconUrl} alt={aug.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span style={{ color: aug.color }}>✦</span>
                    )}
                  </div>
                </div>
                <div className="font-display text-sm sm:text-lg font-bold text-[#fff8ea] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">{aug.name}</div>
                <div className="text-[11px] sm:text-xs text-[#d4cbe8] leading-relaxed">{aug.desc}</div>
                {effectLines.length > 0 && (
                  <div
                    data-testid="augment-effect-summary"
                    className="mt-auto flex flex-wrap justify-center gap-1 pt-1"
                  >
                    {effectLines.slice(0, 6).map((line) => (
                      <span
                        key={line}
                        className="px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold leading-none border"
                        style={{
                          background: 'rgba(14, 8, 30, 0.82)',
                          borderColor: 'rgba(180, 150, 255, 0.45)',
                          color: isPrismatic ? '#9ff8ff' : '#ffe08a',
                        }}
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                )}
                <div className="text-[10px] sm:text-[11px] font-bold tracking-[0.14em] uppercase pt-1" style={{ color: isPrismatic ? '#d7b8ff' : aug.color }}>
                  {isPrismatic ? 'Prismatic · 프리즘 등급' : aug.tier === 'gold' ? 'Gold · 골드 등급' : 'Silver · 실버 등급'}
                </div>
              </button>
                {onRerollAugment && (
                  <button
                    type="button"
                    data-testid={`augment-reroll-slot-${slotIdx}`}
                    disabled={slotRerollsLeft <= 0}
                    onClick={() => onRerollAugment(slotIdx)}
                    className="w-full py-1.5 px-3 text-[11px] font-bold flex items-center justify-center gap-1.5 bg-[#1b142c]/95 border border-[#7c65c9] text-[#dfd1ff] hover:brightness-115 cursor-pointer disabled:opacity-35 disabled:cursor-default transition-opacity"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {slotRerollsLeft > 0 ? `새로고침 (${slotRerollsLeft})` : '사용 완료'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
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
        <h2 className="text-lg sm:text-xl font-bold text-[#f4e8ce]">일시정지</h2>
        <div className="grid grid-cols-3 gap-1.5">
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

export function GameOverModal({ hud, onRestart }: GameOverModalProps) {
  const eg = hud.endGame;
  if (!eg) return null;

  return (
    <div className={`fixed inset-0 z-30 flex items-start justify-center overflow-y-auto bg-[#070706]/80 safe-pad ${eg.victory ? 'victory-backdrop' : ''}`}>
      <div className={`tft-frame w-full max-w-md my-auto p-5 sm:p-7 flex flex-col gap-3 sm:gap-5 text-center ${eg.victory ? 'victory-card' : ''}`}>
        <div className="flex flex-col items-center gap-2">
          {eg.victory ? (
            <Crown className="w-12 h-12 text-[#ffd452] victory-crown" />
          ) : eg.top4 ? (
            <Trophy className="w-11 h-11 text-[#ffd452]" />
          ) : (
            <Trophy className="w-11 h-11 text-[#c8aa6e]" />
          )}
          <div className="text-xs font-bold text-[#c8aa6e]">최종 순위 #{eg.placement} / 8</div>
          <h2 className="text-2xl font-bold text-[#f5ebd6]">
            {eg.victory ? '최종 우승!' : eg.top4 ? '상위 4위 달성!' : '대전 종료'}
          </h2>
          {eg.top4 && (
            <div
              data-testid="gameover-top4"
              className="px-2.5 py-1 text-[10px] font-bold border"
              style={{ background: 'rgba(255,212,82,0.14)', borderColor: '#ffd452', color: '#ffe08a' }}
            >
              {eg.victory ? '우승 · TOP 4' : 'TOP 4 진출 달성'}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-[#15130f] border border-[#403725] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">도달 스테이지</div>
            <div className="font-num text-base font-bold text-[#f0d797] mt-0.5">{eg.stageLabel}</div>
          </div>
          <div className="bg-[#15130f] border border-[#403725] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">승리 라운드</div>
            <div className="font-num text-base font-bold text-[#c8aa6e] mt-0.5">
              {eg.roundsWon}/{eg.roundsPlayed}
            </div>
          </div>
          <div className="bg-[#15130f] border border-[#403725] p-2.5">
            <div className="text-[10px] text-[#8fa1b5]">3성 기물</div>
            <div className="font-num text-base font-bold text-[#ffd452] mt-0.5">{eg.threeStarCount}</div>
          </div>
        </div>

        {hud.standings.length > 0 && (
          <div data-testid="final-standings" className="bg-[#10100d] border border-[#403725] p-2 flex flex-col gap-1 text-left">
            <div className="text-[9px] tracking-[0.14em] uppercase text-[#8fa1b5] px-0.5 pb-0.5">최종 순위표</div>
            {hud.standings.map((s) => (
              <div
                key={`${s.placement}-${s.id}`}
                data-testid={`standing-${s.placement}`}
                className={`flex items-center justify-between gap-2 px-1.5 py-1 text-[10px] ${
                  s.isHuman ? 'bg-[#c8aa6e]/15 border border-[#c8aa6e]/60' : 'bg-white/[0.02] border border-white/[0.04]'
                } ${s.eliminated && !s.isHuman ? 'opacity-55' : ''}`}
              >
                <span className="font-num font-bold text-[#f0d797] w-6">#{s.placement}</span>
                <span className="flex-1 truncate text-[#efe7d6]">
                  {s.name}
                  {s.isHuman ? ' (나)' : ''}
                  {s.placement <= 4 ? ' · TOP 4' : ''}
                </span>
                <span className="font-num font-semibold text-[#9fd8ff]">{s.hp} HP</span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          data-start="true"
          onClick={onRestart}
          className="tft-btn-primary py-3 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>다시 도전하기</span>
        </button>
      </div>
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

export function AnvilModal({ choices, onChoose }: { choices: string[]; onChoose: (id: string) => void }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 z-40 flex justify-center">
      <div className="pointer-events-auto rounded-xl border border-[#c8aa6e] bg-[#0b1420]/95 p-3 shadow-2xl">
        <p className="mb-2 text-center text-sm font-bold text-[#ffe699]">조합 아이템 모루</p>
        <div className="flex gap-2">
          {choices.map((id) => (
            <button key={id} type="button" onClick={() => onChoose(id)} className="flex w-20 flex-col items-center gap-1 rounded-lg border border-white/15 p-2 text-[11px] text-white hover:border-[#ffd452]">
              {ITEMS[id]?.iconUrl && <img src={ITEMS[id].iconUrl} alt="" className="h-10 w-10" />}
              {ITEMS[id]?.name ?? id}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
