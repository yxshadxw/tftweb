import { useSyncExternalStore } from 'react';

/** The planned team: marked in the shop, kept between games. */
export interface TeamPlan {
  ids: string[];
  /** Whether planned champions are marked in the shop. */
  marks: boolean;
}

const KEY = 'tft_team_plan';
export const PLAN_SIZE = 10;
const listeners = new Set<() => void>();
const past: string[][] = [];

function read(): TeamPlan {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '') as Partial<TeamPlan>;
    const ids = Array.isArray(raw.ids) ? raw.ids.filter((x): x is string => typeof x === 'string').slice(0, PLAN_SIZE) : [];
    return { ids, marks: raw.marks !== false };
  } catch {
    return { ids: [], marks: true };
  }
}

let plan = read();

function write(next: TeamPlan): void {
  plan = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
  } catch {
    // Storage may be blocked; the plan then lasts for this visit only.
  }
  listeners.forEach((l) => l());
}

export function setPlanIds(ids: string[]): void {
  past.push(plan.ids);
  write({ ...plan, ids: [...new Set(ids)].slice(0, PLAN_SIZE) });
}

export function undoPlan(): void {
  const ids = past.pop();
  if (ids) write({ ...plan, ids });
}

export function togglePlanMarks(): void {
  write({ ...plan, marks: !plan.marks });
}

export function useTeamPlan(): TeamPlan {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => plan,
  );
}
