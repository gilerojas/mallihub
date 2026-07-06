import type { ReactNode } from 'react'

import { getMlbTeamLogoUrl } from '@/lib/mlbTeamLogo'
import type { TopPlayer } from '@/lib/server/contracts'

function MlbTeamMeta({ mlbTeam }: { mlbTeam: string }) {
  const logoUrl = getMlbTeamLogoUrl(mlbTeam)

  return (
    <span className="inline-flex items-center gap-2 min-w-0 text-text-secondary/80">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote MLB SVG; app does not use next/image elsewhere
        <img
          src={logoUrl}
          alt=""
          width={20}
          height={20}
          className="h-5 w-5 shrink-0 object-contain"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span
          className="material-symbols-outlined text-[18px] leading-none shrink-0 text-text-secondary/50"
          aria-hidden
        >
          sports_baseball
        </span>
      )}
      <span className="text-[10px] font-medium truncate">{mlbTeam}</span>
    </span>
  )
}

export function LeaderboardPlayerRow({
  player,
  value,
}: {
  player: TopPlayer
  value: ReactNode
}) {
  const showMeta = Boolean(player.team || player.mlbTeam)

  return (
    <div className="ml-3 grid flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 min-w-0">
      <div className="flex flex-col gap-1 min-w-0">
        <span className="font-bold text-text-primary text-sm truncate">{player.name}</span>
        {showMeta ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            {player.team ? (
              <span className="text-[10px] font-bold text-text-secondary bg-page-bg px-1.5 py-0.5 rounded-md shrink-0">
                {player.team}
              </span>
            ) : null}
            {player.mlbTeam ? <MlbTeamMeta mlbTeam={player.mlbTeam} /> : null}
          </div>
        ) : null}
      </div>
      <div className="font-mono font-black text-text-primary text-sm tabular-nums shrink-0 text-right">{value}</div>
    </div>
  )
}
