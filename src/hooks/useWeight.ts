import { useState } from 'react';

export function useWeight() {
  const [data, setData] = useState([72.1, 72.0, 71.9, 71.8, 71.9, 71.7, 71.8]);
  const addPoint = (d: number) => setData((arr) => [...arr.slice(-6), arr[arr.length - 1] + d]);
  return { data, addPoint };
}