import { RotateCcw, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_PENGU_CUSTOMIZATION,
  PENGU_ACCESSORY_PRESETS,
  PENGU_AURA_PRESETS,
  PENGU_SKIN_PRESETS,
  PenguCustomization,
} from '../game/penguCustomization';

interface PenguCustomizerProps {
  config: PenguCustomization;
  onChange: (next: PenguCustomization) => void;
  onEmote: (kind: 'victory' | 'defeat') => void;
  onClose: () => void;
}

export function PenguCustomizer({ config, onChange, onEmote, onClose }: PenguCustomizerProps) {
  return (
    <div
      role="dialog"
      aria-label="펭구 모델 커스텀"
      data-testid="pengu-customizer"
      className="fixed inset-0 z-50 flex items-center justify-end p-4 sm:p-8 pointer-events-none"
    >
      <div className="tft-hex-panel pointer-events-auto w-full max-w-[300px] p-4 flex flex-col gap-3.5 text-[#f0e6d2] shadow-[0_18px_48px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#c8aa6e]/30">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#ffd452]" />
            <span className="font-display text-sm font-bold tracking-wide text-[#f7eed8]">펭구 커스텀</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_PENGU_CUSTOMIZATION })}
              title="기본값으로 초기화"
              className="p-1 text-[#9fb2c8] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1 text-[#9fb2c8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Skin tint preset */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold tracking-wider text-[#d9c18a] uppercase">스킨 테마</div>
          <div className="grid grid-cols-3 gap-1.5">
            {PENGU_SKIN_PRESETS.map((preset) => {
              const active = config.skin === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`pengu-skin-${preset.id}`}
                  onClick={() => onChange({ ...config, skin: preset.id })}
                  className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-[2px] border text-[9.5px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2a2212] border-[#ffd452] text-[#fff6dc]'
                      : 'bg-[#0d151d] border-[#2c3f52] text-[#b4c4d4] hover:border-[#8a7245]'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/30 shadow-inner"
                    style={{ background: preset.swatch }}
                  />
                  <span className="truncate w-full text-center">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Star tier */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold tracking-wider text-[#d9c18a] uppercase">성급 / 크기</div>
          <div className="grid grid-cols-3 gap-1.5">
            {([1, 2, 3] as const).map((star) => {
              const active = config.star === star;
              return (
                <button
                  key={star}
                  type="button"
                  data-testid={`pengu-star-${star}`}
                  onClick={() => onChange({ ...config, star })}
                  className={`py-1.5 rounded-[2px] border text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2a2212] border-[#ffd452] text-[#ffe184]'
                      : 'bg-[#0d151d] border-[#2c3f52] text-[#9eb2c6] hover:border-[#8a7245]'
                  }`}
                >
                  {'★'.repeat(star)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Aura ring */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold tracking-wider text-[#d9c18a] uppercase">오라 링</div>
          <div className="grid grid-cols-5 gap-1">
            {PENGU_AURA_PRESETS.map((aura) => {
              const active = config.aura === aura.id;
              return (
                <button
                  key={aura.id}
                  type="button"
                  data-testid={`pengu-aura-${aura.id}`}
                  onClick={() => onChange({ ...config, aura: aura.id })}
                  title={aura.label}
                  className={`flex flex-col items-center gap-1 py-1.5 px-0.5 rounded-[2px] border text-[8.5px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#1a2634] border-[#ffd452] text-white'
                      : 'bg-[#0d151d] border-[#2c3f52] text-[#9eb2c6] hover:border-[#8a7245]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/25"
                    style={{
                      background: aura.secondary
                        ? `linear-gradient(135deg, ${aura.color}, ${aura.secondary})`
                        : aura.color,
                    }}
                  />
                  <span className="truncate w-full text-center">{aura.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accessory */}
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold tracking-wider text-[#d9c18a] uppercase">머리 장식</div>
          <div className="grid grid-cols-3 gap-1.5">
            {PENGU_ACCESSORY_PRESETS.map((acc) => {
              const active = config.accessory === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  data-testid={`pengu-acc-${acc.id}`}
                  onClick={() => onChange({ ...config, accessory: acc.id })}
                  className={`py-1.5 px-1 rounded-[2px] border text-[10px] font-bold cursor-pointer ${
                    active
                      ? 'bg-[#2a2212] border-[#ffd452] text-[#fff6dc]'
                      : 'bg-[#0d151d] border-[#2c3f52] text-[#9eb2c6] hover:border-[#8a7245]'
                  }`}
                >
                  {acc.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live emote preview */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
          <button
            type="button"
            data-testid="pengu-emote-victory"
            onClick={() => onEmote('victory')}
            className="flex-1 py-1.5 text-[10.5px] font-bold tft-btn-gold cursor-pointer rounded-[2px]"
          >
            승리 춤
          </button>
          <button
            type="button"
            data-testid="pengu-emote-defeat"
            onClick={() => onEmote('defeat')}
            className="flex-1 py-1.5 text-[10.5px] font-bold bg-[#14202b] border border-[#4c6278] text-[#dbe8f5] hover:border-[#c8aa6e] cursor-pointer rounded-[2px]"
          >
            도발
          </button>
        </div>
        <div className="text-[9px] text-[#8ea3b8] text-center leading-tight">
          설정은 자동 저장되며 전장과 로비 3D 펭구에 즉시 반영됩니다.
        </div>
      </div>
    </div>
  );
}
