import foods from '@/data/foods';
import { useMemo, useState } from 'react';

export function useFakeSearch(seedQuery: string = '') {
  const [query, setQuery] = useState(seedQuery);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return foods.slice(0, 20);
    return foods.filter((f) => f.name.toLowerCase().includes(q) || f.brand.toLowerCase().includes(q));
  }, [query]);

  return { query, setQuery, results };
}