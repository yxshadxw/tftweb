import { FormEvent, useState } from 'react';
import { Crown, LogIn, ShieldCheck, Sparkles, UserPlus } from 'lucide-react';
import { SET_LABEL } from '../game/data';

interface AuthScreenProps {
  defaultName?: string;
  onLogin: (name: string, password: string) => Promise<void>;
  onSignup: (name: string, password: string) => Promise<void>;
  onGuest: (name: string) => Promise<void>;
}

export function AuthScreen({ defaultName = '', onLogin, onSignup, onGuest }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState(defaultName);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setError(null);
    setConfirm('');
  };

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : '요청을 처리하지 못했습니다.');
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 14) {
      setError('소환사 이름은 2~14자로 입력하세요.');
      return;
    }
    if (password.length < 4) {
      setError('비밀번호는 4자 이상 입력하세요.');
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setError('비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    void run(() =>
      mode === 'signup' ? onSignup(cleanName, password) : onLogin(cleanName, password),
    );
  };

  const handleGuest = () => {
    const cleanName = name.trim();
    if (cleanName.length > 0 && (cleanName.length < 2 || cleanName.length > 14)) {
      setError('소환사 이름은 2~14자로 입력하세요.');
      return;
    }
    void run(() => onGuest(cleanName || '게스트'));
  };

  return (
    <div
      data-testid="auth-screen"
      className="tft-auth fixed inset-0 z-[70] overflow-y-auto flex flex-col text-[#f4ebd8]"
    >
      <div className="pointer-events-none absolute inset-0 tft-auth-backdrop" />

      <header className="relative flex items-center justify-between gap-3 px-4 sm:px-8 pt-4 sm:pt-6">
        <div className="flex items-center gap-2.5">
          <div className="tft-emblem w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center">
            <Crown className="w-5 h-5 text-[#1a1408]" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-sm sm:text-base font-bold tracking-[0.18em] text-[#f0d797]">
              TEAMFIGHT TACTICS
            </div>
            <div className="text-[10px] tracking-[0.2em] text-[#9fb2c8] uppercase">Set 19 · Prismatic Tour</div>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-bold text-[#c8aa6e]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{SET_LABEL}</span>
        </div>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-4 py-6 sm:py-8">
        <div className="tft-auth-card w-full max-w-[420px] p-5 sm:p-7 flex flex-col gap-4">
          <div className="flex flex-col items-center text-center gap-1.5">
            <div className="tft-emblem w-14 h-14 flex items-center justify-center">
              <Crown className="w-7 h-7 text-[#1a1408]" />
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-wide text-[#f7e8c6] leading-tight">
              전략적 팀 전투
            </h1>
            <p className="text-xs text-[#9fb2c8] leading-relaxed">
              계정으로 로그인하고 전적·레벨을 저장하세요.
              <br />
              처음이라면 회원가입 후 바로 플레이할 수 있습니다.
            </p>
          </div>

          <div className="grid grid-cols-2 border border-[#3e4c5e] bg-[#0a121d]">
            <button
              type="button"
              data-testid="auth-tab-login"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-[#1b2a3c] text-[#f5dfa8] shadow-[inset_0_-2px_0_#c8aa6e]'
                  : 'text-[#8ea3b8] hover:text-[#d9e4ef]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>로그인</span>
            </button>
            <button
              type="button"
              data-testid="auth-tab-signup"
              onClick={() => switchMode('signup')}
              className={`py-2 text-xs sm:text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'signup'
                  ? 'bg-[#1b2a3c] text-[#f5dfa8] shadow-[inset_0_-2px_0_#c8aa6e]'
                  : 'text-[#8ea3b8] hover:text-[#d9e4ef]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>회원가입</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
            <div className="flex flex-col gap-1">
              <label htmlFor="auth-name" className="text-[11px] font-bold text-[#d9c18a]">
                소환사 이름
              </label>
              <input
                id="auth-name"
                data-testid="auth-name"
                type="text"
                autoComplete="username"
                maxLength={14}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="2~14자"
                className="tft-auth-input px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="auth-password" className="text-[11px] font-bold text-[#d9c18a]">
                비밀번호
              </label>
              <input
                id="auth-password"
                data-testid="auth-password"
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                maxLength={64}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="4자 이상"
                className="tft-auth-input px-3 py-2 text-sm"
              />
            </div>

            {mode === 'signup' && (
              <div className="flex flex-col gap-1">
                <label htmlFor="auth-confirm" className="text-[11px] font-bold text-[#d9c18a]">
                  비밀번호 확인
                </label>
                <input
                  id="auth-confirm"
                  data-testid="auth-confirm"
                  type="password"
                  autoComplete="new-password"
                  maxLength={64}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="비밀번호 다시 입력"
                  className="tft-auth-input px-3 py-2 text-sm"
                />
              </div>
            )}

            {error && (
              <div
                data-testid="auth-error"
                role="alert"
                className="px-3 py-2 bg-[#3d1818] border border-[#a84040] text-xs font-semibold text-[#ffc4c4]"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              data-testid="auth-submit"
              disabled={busy}
              className="tft-play-btn py-3 flex items-center justify-center gap-2 text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              {mode === 'signup' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{busy ? '처리 중…' : mode === 'signup' ? '회원가입 후 시작' : '로그인'}</span>
            </button>
          </form>

          <div className="flex items-center gap-2 text-[10px] text-[#6f849a]">
            <span className="h-px flex-1 bg-[#26374a]" />
            <span>또는</span>
            <span className="h-px flex-1 bg-[#26374a]" />
          </div>

          <button
            type="button"
            data-testid="auth-guest"
            disabled={busy}
            onClick={handleGuest}
            className="py-2.5 px-4 bg-[#121b27] border border-[#3f5064] hover:border-[#c8aa6e] text-xs font-bold text-[#dbe6f2] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4 text-[#8fb7d9]" />
            <span>게스트로 둘러보기 · 계정 없이 체험</span>
          </button>
        </div>
      </main>

      <footer className="relative px-4 pb-4 text-center">
        <div className="text-[9px] sm:text-[10px] leading-relaxed text-[#5f7389]" data-testid="copyright-notice">
          팬메이드 비상업 프로젝트 · TFT(Teamfight Tactics) 및 모든 챔피언·아이템·증강·UI 에셋의 저작권은 Riot Games, Inc.에 있습니다.
          에셋 출처: CommunityDragon · Riot Data Dragon · lolchess (제작자 허가 하에 사용) · <span className="font-num">Set 19 / Patch 19.2</span>
        </div>
      </footer>
    </div>
  );
}
