import { useState } from 'react';

export function useHydration() {
  const [water, setWater] = useState(5);
  return { water, addGlass: () => setWater((w) => w + 1) };
}