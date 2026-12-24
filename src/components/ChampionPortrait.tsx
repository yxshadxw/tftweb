import { useEffect, useState } from 'react';
import { CHAMPIONS, DEFAULT_CHAMPION_ID } from '../game/data';

interface ChampionPortraitProps {
  champId: string;
  className?: string;
  variant?: 'portrait' | 'splash';
}

export function ChampionPortrait({
  champId,
  className = 'w-full h-full',
  variant = 'portrait',
}: ChampionPortraitProps) {
  const def = CHAMPIONS[champId] ?? CHAMPIONS[DEFAULT_CHAMPION_ID];
  const rawSources =
    variant === 'splash'
      ? [def.shopSplashUrl, def.portraitUrl, def.fallbackPortraitUrl]
      : [def.portraitUrl, def.fallbackPortraitUrl];
  const sources = Array.from(
    new Set(rawSources.filter((u): u is string => Boolean(u))),
  );
  const [srcIndex, setSrcIndex] = useState(0);

  useEffect(() => {
    setSrcIndex(0);
  }, [champId, variant]);

  const activeSrc = sources[srcIndex];

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={def.name}
        onError={() => setSrcIndex((prev) => prev + 1)}
        className={`${className} object-cover ${variant === 'splash' ? 'object-center' : 'object-top'}`}
      />
    );
  }

  return (
    <div
      className={`${className} flex items-center justify-center font-bold text-sm text-[#f0e6d2]`}
      style={{
        background: `linear-gradient(135deg, ${def.palette.primary}, ${def.palette.secondary})`,
      }}
      aria-label={def.name}
      role="img"
    >
      {def.name.slice(0, def.isPvE ? 1 : 2)}
    </div>
  );
}
