import seed from '@/data/seed';
import { useCallback, useMemo, useState } from 'react';

export function useMeals() {
  const [day, setDay] = useState(seed.day);

  const totals = useMemo(() => {
    const t = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const e of day.entries) {
      t.calories += e.food.calories * e.servings;
      t.protein += e.food.protein * e.servings;
      t.carbs += e.food.carbs * e.servings;
      t.fat += e.food.fat * e.servings;
    }
    return t;
  }, [day]);

  const refresh = useCallback(async () => {
    await new Promise((r) => setTimeout(r, 500));
  }, []);

  const quickAdd = (cal: number) => {
    const e = { id: String(Date.now()), meal: 'Snacks' as const, servings: 1, food: { id: 'qa', name: 'Quick Add', calories: cal, protein: 0, carbs: 0, fat: 0, brand: 'NutriDash' } };
    setDay((d) => ({ ...d, entries: [e, ...d.entries] }));
  };

  const removeEntry = (id: string) => setDay((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) }));
  const getEntry = (id: string) => day.entries.find((e) => e.id === id)!;
  const updateEntry = (id: string, patch: Partial<{ servings: number }>) => setDay((d) => ({ ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  const setGoals = (goals: any) => setDay((d) => ({ ...d, goals }));

  return {
    today: day,
    totals,
    refresh,
    quickAdd,
    removeEntry,
    getEntry,
    updateEntry,
    setGoals,
  };
}