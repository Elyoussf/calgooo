// src/hooks/useSteps.ts
// Calgooo — offline step counting with native pedometer (when permitted)
// and a strict accelerometer fallback (vertical projection + peak/valley + cadence gate).
// Expo SDK 50+
// deps: expo-sensors, @react-native-async-storage/async-storage

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Accelerometer, Pedometer } from 'expo-sensors';
import { useCallback, useEffect, useRef, useState } from 'react';

/* -------------------- Types -------------------- */
export type Method = 'native' | 'accel' | 'none';
export type Sensitivity = 'low' | 'medium' | 'high';

type UseStepsOptions = {
  /** Strictness of accelerometer detector (low = strictest, fewest false positives) */
  sensitivity?: Sensitivity;
  /** Force a method for this hook instance ('native' | 'accel' | 'none' | 'auto') */
  forceMethod?: Method | 'auto';
  /** How long to wait for native step events before falling back (ms) */
  nativeSilentFallbackMs?: number;
};

/* -------------------- Storage keys -------------------- */
const KEY_METHOD = 'calgooo:steps_method';
const KEY_STEPS_PREFIX = 'calgooo:steps:'; // + YYYY-MM-DD

const todayKey = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/* -------------------- Strict accel step detector -------------------- */
/**
 * Stricter algorithm to reduce overcounting:
 * - vertical projection (onto gravity vector) to ignore sideways shakes
 * - valley→peak prominence (minDelta) + adaptive threshold (mean + k*σ)
 * - human cadence gate (300–900ms between steps)
 */
function createStrictStepDetector(opts: { sensitivity: Sensitivity }) {
  // Tuning by sensitivity (low = strictest)
  const S = {
    low:    { k: 1.6, minDelta: 0.22, minThr: 0.20 },
    medium: { k: 1.3, minDelta: 0.16, minThr: 0.15 },
    high:   { k: 1.1, minDelta: 0.13, minThr: 0.12 },
  }[opts.sensitivity];

  // Low-pass gravity vector (EMA)
  let gx = 0, gy = 0, gz = 9.81;
  const alpha = 0.92; // gravity smoothing

  // Baseline stats on |vertical| (EMA mean/var)
  let mean = 0, varEwma = 0;
  const beta = 0.985; // ~1.3s horizon

  // Peak/valley + cadence
  let prevV = 0, prevSlope = 0;
  let valley = 0;               // last valley value
  let peakCandidate = -Infinity;
  let lastStepTs = 0;

  return (ax: number, ay: number, az: number, now: number) => {
    // 1) Update gravity vector
    gx = alpha * gx + (1 - alpha) * ax;
    gy = alpha * gy + (1 - alpha) * ay;
    gz = alpha * gz + (1 - alpha) * az;

    // 2) Linear acceleration (remove gravity)
    const lx = ax - gx, ly = ay - gy, lz = az - gz;

    // 3) Vertical component = projection of linear accel on gravity dir
    const gNorm = Math.max(1e-6, Math.hypot(gx, gy, gz));
    const v = (lx * gx + ly * gy + lz * gz) / gNorm; // signed vertical

    // init valley on first run
    if (peakCandidate === -Infinity) valley = v;

    // 4) Update baseline stats on |v|
    const absV = Math.abs(v);
    mean = beta * mean + (1 - beta) * absV;
    const diff = absV - mean;
    varEwma = beta * varEwma + (1 - beta) * (diff * diff);
    const sigma = Math.sqrt(Math.max(1e-6, varEwma));
    const thr = Math.max(S.minThr, mean + S.k * sigma);

    // 5) Peak/valley tracking with hysteresis
    const slope = v - prevV;
    if (slope > 0) {
      // climbing: track highest point
      if (v > peakCandidate) peakCandidate = v;
    } else if (slope < 0) {
      // descending: track lowest valley
      if (v < valley) valley = v;
    }

    // 6) Detect crest: slope flips + amplitude ok + cadence ok
    let stepped = false;
    const crest = prevSlope > 0 && slope <= 0;
    if (crest) {
      const delta = peakCandidate - valley; // prominence
      const dt = now - lastStepTs;

      const cadenceOk = dt >= 300 && dt <= 900;  // ~66–200 spm
      const amplitudeOk = delta >= S.minDelta && delta >= thr;

      if (cadenceOk && amplitudeOk) {
        stepped = true;
        lastStepTs = now;

        // reset for next cycle (start new valley from current v)
        valley = v;
      }

      // in any case, reset peak candidate after crest
      peakCandidate = -Infinity;
    }

    prevV = v; prevSlope = slope;
    return stepped;
  };
}

/* -------------------- Storage helpers -------------------- */
async function loadMethod(): Promise<Method | null> {
  const v = await AsyncStorage.getItem(KEY_METHOD);
  return (v as Method) || null;
}
export async function saveMethod(method: Method) {
  await AsyncStorage.setItem(KEY_METHOD, method);
}
export async function clearSavedMethod() {
  await AsyncStorage.removeItem(KEY_METHOD);
}
async function getStoredSteps(key: string) {
  const v = await AsyncStorage.getItem(KEY_STEPS_PREFIX + key);
  return v ? parseInt(v, 10) || 0 : 0;
}
async function setStoredSteps(key: string, n: number) {
  await AsyncStorage.setItem(KEY_STEPS_PREFIX + key, String(n));
}

/* -------------------- Capability probe (for onboarding) -------------------- */
export async function checkStepSupport(): Promise<{ supported: boolean; method: Method }> {
  try {
    const hasPedo = await Pedometer.isAvailableAsync();
    if (hasPedo) return { supported: true, method: 'native' };
  } catch {}
  try {
    const hasAccel = await Accelerometer.isAvailableAsync();
    if (hasAccel) return { supported: true, method: 'accel' };
  } catch {}
  return { supported: false, method: 'none' };
}

/* -------------------- Main hook -------------------- */
export function useSteps(options?: UseStepsOptions) {
  const {
    sensitivity = 'low',                 // default strict to reduce overcount
    forceMethod = 'auto',
    nativeSilentFallbackMs = 5000,
  } = options || {};

  const [method, setMethod] = useState<Method>('none');
  const [supported, setSupported] = useState(false);
  const [checking, setChecking] = useState(true);
  const [steps, setSteps] = useState(0);

  const subRef = useRef<any>(null);
  const detectorRef = useRef<ReturnType<typeof createStrictStepDetector> | null>(null);
  const dayKeyRef = useRef(todayKey());
  const stepsRef = useRef(0);
  const eventsSeenRef = useRef(0);

  useEffect(() => { stepsRef.current = steps; }, [steps]);

  // Decide method: forced → stored → HW probe
  useEffect(() => {
    let alive = true;
    (async () => {
      setChecking(true);

      if (forceMethod !== 'auto') {
        setMethod(forceMethod);
        setSupported(forceMethod !== 'none');
        setChecking(false);
        return;
      }

      const stored = await loadMethod();
      if (stored) {
        setMethod(stored);
        setSupported(stored !== 'none');
        setChecking(false);
        return;
      }

      const hw = await checkStepSupport();
      if (!alive) return;
      setMethod(hw.method);
      setSupported(hw.supported);
      setChecking(false);
    })();
    return () => { alive = false; };
  }, [forceMethod]);

  // Load today's steps
  useEffect(() => {
    (async () => {
      const v = await getStoredSteps(dayKeyRef.current);
      setSteps(v);
    })();
  }, [method]);

  // Day rollover at local midnight (poll)
  useEffect(() => {
    const id = setInterval(async () => {
      const k = todayKey();
      if (k !== dayKeyRef.current) {
        dayKeyRef.current = k;
        const v = await getStoredSteps(k);
        setSteps(v);
      }
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const persist = useCallback(async (n: number) => {
    setSteps(n);
    await setStoredSteps(dayKeyRef.current, n);
  }, []);

  const stop = useCallback(() => {
    subRef.current?.remove?.();
    subRef.current = null;
  }, []);

  const startAccel = useCallback(async () => {
    const ok = await Accelerometer.isAvailableAsync();
    if (!ok) throw new Error('accelerometer unavailable');

    detectorRef.current = createStrictStepDetector({ sensitivity });
    Accelerometer.setUpdateInterval(20); // ~50 Hz for cleaner peaks

    subRef.current = Accelerometer.addListener(async ({ x, y, z }) => {
      if (detectorRef.current?.(x, y, z, Date.now())) {
        await persist(stepsRef.current + 1);
      }
    });
  }, [persist, sensitivity]);

  const startNative = useCallback(async () => {
    // iOS/Android 10+ permission flow
    const gp = await (Pedometer.getPermissionsAsync?.() ?? Promise.resolve({ status: 'denied' as const }));
    if (gp.status !== 'granted') {
      const rp = await (Pedometer.requestPermissionsAsync?.() ?? Promise.resolve({ status: 'denied' as const }));
      if (rp.status !== 'granted') throw new Error('motion permission denied');
    }

    // Seed with OS count for today (if available)
    try {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const { steps: osSteps } = await Pedometer.getStepCountAsync(start, new Date());
      await persist(osSteps);
    } catch {}

    eventsSeenRef.current = 0;

    subRef.current = Pedometer.watchStepCount(async ({ steps: delta }) => {
      eventsSeenRef.current += 1;
      await persist(stepsRef.current + delta);
    });

    // Auto-fallback if native emits nothing
    setTimeout(async () => {
      if (eventsSeenRef.current === 0) {
        stop();
        setMethod('accel'); setSupported(true);
        await saveMethod('accel');
        await startAccel();
      }
    }, nativeSilentFallbackMs);
  }, [persist, startAccel, nativeSilentFallbackMs, stop]);

  const start = useCallback(async () => {
    stop();
    try {
      if (method === 'native') await startNative();
      else if (method === 'accel') await startAccel();
    } catch (e) {
      // Fallback on any native error (incl. permission denied in Expo Go)
      if (method === 'native') {
        try {
          if (await Accelerometer.isAvailableAsync()) {
            setMethod('accel'); setSupported(true);
            await saveMethod('accel'); await startAccel(); return;
          }
        } catch {}
        setMethod('none'); setSupported(false);
      }
      console.log('useSteps start error:', e);
    }
  }, [method, startNative, startAccel, stop]);

  return {
    supported,
    method,
    stepsToday: steps,
    start,
    stop,
    checking,
  };
}
