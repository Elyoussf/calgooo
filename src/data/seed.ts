// src/data/seed.ts
import foods, { Food } from '@/data/foods';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';
export type MealEntry = {
  id: string;
  meal: MealType;
  servings: number;
  food: Food;
};
export type Day = {
  dateISO: string;
  dateLabel: string;
  goals: { calories: number; protein: number; carbs: number; fat: number };
  entries: MealEntry[];
};

const byId = (id: string) => {
  const f = foods.find((x) => x.id === id);
  if (!f) throw new Error(`Seed: food id "${id}" not found in foods.ts`);
  return f;
};

const todayISO = new Date().toISOString();
const dateLabel = new Date().toDateString();

export const day: Day = {
  dateISO: todayISO,
  dateLabel,
  goals: { calories: 2400, protein: 160, carbs: 260, fat: 70 },
  entries: [
    { id: 'e1', meal: 'Breakfast', servings: 1, food: byId('f3') }, // Oats
    { id: 'e2', meal: 'Breakfast', servings: 1, food: byId('f1') }, // Greek Yogurt
    { id: 'e3', meal: 'Lunch',     servings: 1.5 as any, food: byId('f2') }, // Chicken Breast
    { id: 'e4', meal: 'Lunch',     servings: 1, food: byId('f8') }, // Rice (cooked)
    { id: 'e5', meal: 'Snacks',    servings: 1, food: byId('f6') }, // Protein Shake
  ],
};

export default { day };
