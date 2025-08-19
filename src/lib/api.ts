// src/lib/api.ts
import Constants from 'expo-constants';

/** Resolve backend base URL
 * Prefer EXPO_PUBLIC_API_BASE_URL for device testing (use your LAN IP).
 */
const DEFAULT_BASE =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Constants?.expoConfig?.extra as any)?.API_BASE_URL ||
  'http://localhost:4000';

// Small wrapper to keep fetch calls tidy
const withTimeout = async <T>(p: Promise<T>, _ms = 15000) => {
  // RN fetch abort is flaky; keep it simple.
  // If you really need aborts, switch to a library that supports it in RN.
  // @ts-ignore
  return await p;
};

/** Shared types for your app */
export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export type Goals = {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
};

export const API = {
  baseUrl: DEFAULT_BASE,

  /** Onboarding: persist basic profile + goal; returns computed goals */
  async bootstrapUser(payload: {
    units: 'metric' | 'imperial';
    age: number;
    weight: { value: number; unit: 'kg' | 'lb'; kg: number };
    height:
      | { value: number; unit: 'cm'; meters: number }
      | { ft: number; in: number; meters: number };
    goal: 'gain' | 'lose' | 'maintain';
    timezone: string;
  }) {
    const res = await withTimeout(
      fetch(`${DEFAULT_BASE}/v1/users/bootstrap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    );
    if (!res.ok) throw new Error(`bootstrap failed ${res.status}`);
    return res.json() as Promise<{ ok: true; goals: Goals; timezone: string }>;
  },

  /** Upload a photo for analysis (server saves image and returns suggestions) */
  async analyzePhoto(opts: { uri: string; filename?: string; mealType?: MealType }) {
    const form = new FormData();
    if (opts.mealType) form.append('mealType', opts.mealType);
    form.append('image', {
      uri: opts.uri,
      name: opts.filename || 'photo.jpg',
      type: 'image/jpeg',
    } as any);

    const res = await withTimeout(
      fetch(`${DEFAULT_BASE}/v1/scan/analyze`, { method: 'POST', body: form }),
      20000
    );
    if (!res.ok) throw new Error(`analyze failed ${res.status}`);
    return res.json() as Promise<{
      image: { id: string; filename: string; url: string; absoluteUrl: string; createdAt: string };
      suggestions: {
        id: string;
        foodName: string;
        serving: string;
        confidence: number;
        macros: {
          caloriesKcal: number;
          proteinG: number;
          carbsG: number;
          fatG: number;
          fiberG: number;
        };
      }[];
    }>;
  },

  /** Log a meal and get back the updated running totals for that day */
  async logMeal(payload: {
    date: string; // YYYY-MM-DD
    type: MealType;
    title?: string | null;
    imageAbsoluteUrl?: string | null;
    macros: {
      caloriesKcal: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      fiberG: number;
    };
  }) {
    const res = await withTimeout(
      fetch(`${DEFAULT_BASE}/v1/meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    );
    if (!res.ok) throw new Error(`log meal failed ${res.status}`);
    return res.json() as Promise<{
      id: string;
      accepted: boolean;
      item: {
        id: string;
        type: MealType;
        title: string;
        imageAbsoluteUrl?: string | null;
        macros: {
          caloriesKcal: number;
          proteinG: number;
          carbsG: number;
          fatG: number;
          fiberG: number;
        };
        createdAt: string;
      };
      totals: {
        caloriesKcal: number;
        proteinG: number;
        carbsG: number;
        fatG: number;
        fiberG: number;
      };
    }>;
  },

  /** Fetch meals + totals for a specific date (Home: always call with today) */
  async getMeals(dateISO: string) {
    const res = await withTimeout(fetch(`${DEFAULT_BASE}/v1/meals?date=${encodeURIComponent(dateISO)}`));
    if (!res.ok) throw new Error(`getMeals failed ${res.status}`);
    return res.json() as Promise<{
      date: string;
      items: {
        id: string;
        type: MealType;
        title: string;
        imageAbsoluteUrl?: string | null;
        macros: {
          caloriesKcal: number;
          proteinG: number;
          carbsG: number;
          fatG: number;
          fiberG: number;
        };
        createdAt: string;
      }[];
      totals: {
        caloriesKcal: number;
        proteinG: number;
        carbsG: number;
        fatG: number;
        fiberG: number;
      };
    }>;
  },

  /** For the “Recent Captures” horizontal gallery */
  async listUploads(limit = 20) {
    const res = await withTimeout(fetch(`${DEFAULT_BASE}/v1/uploads?limit=${limit}`));
    if (!res.ok) throw new Error(`list uploads failed ${res.status}`);
    return res.json() as Promise<{
      items: { id: string; url: string; absoluteUrl: string; createdAt: string }[];
    }>;
  },
};
