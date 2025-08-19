// src/hooks/useUser.ts
export type Units = 'metric' | 'imperial';
export type Goal = 'gain' | 'lose' | 'maintain';

export type UserProfile = {
  age: number | '';
  weight: number | '';   // kg (metric) or lb (imperial)
  height: number | '';   // cm (metric) or inches (imperial)
  units: Units;
  goal: Goal;
  timezone: string;
};

// For now: always ask on launch
export const ALWAYS_ASK = true;

export function defaultProfile(): UserProfile {
  const tz =
    Intl.DateTimeFormat?.().resolvedOptions?.().timeZone ?? 'UTC';
  return {
    age: '',
    weight: '',
    height: '',
    units: 'metric',
    goal: 'maintain',
    timezone: tz,
  };
}
