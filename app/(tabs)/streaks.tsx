// app/(tabs)/streaks.tsx
import Card from '@/components/Card';
import TopBar from '@/components/TopBar';
import { useTheme } from '@/theme';
import { useFocusEffect } from '@react-navigation/native';
import Constants from 'expo-constants';
import { Award, ChevronDown, Flame, Trophy } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

/* Types from server */
type StreakDay = { date: string; hit: boolean; score: number }; // score 0..4 (ints)
type StreakSummary = {
  range: { start: string; end: string; weeks: number };
  goals: { caloriesKcal: number };
  days: StreakDay[];
  currentStreak: number; // int
  bestStreak: number;    // int
  hits7: number;         // int
  hits30: number;        // int
};

const SERVER =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
    (Constants?.expoConfig?.extra as any)?.API_BASE_URL ||
    'http://localhost:4000';
  

const BADGE_TIERS = [7, 14, 30, 60, 90, 120];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const isEarned = (best: number, tier: number) => best >= tier;

export default function StreaksScreen() {
  const { colors, spacing } = useTheme();

  const [summary, setSummary] = useState<StreakSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // detect "just earned" badges when we fetch
  const prevBestRef = useRef<number>(0);
  const [newlyEarned, setNewlyEarned] = useState<number[] | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      setErr(null);
      const r = await fetch(`${SERVER}/v1/streaks/summary?weeks=12`);
      const json: StreakSummary = await r.json();

      const prevBest = prevBestRef.current ?? 0;
      const justUnlocked = BADGE_TIERS.filter(t => prevBest < t && json.bestStreak >= t);
      if (justUnlocked.length) {
        setNewlyEarned(justUnlocked);
        setTimeout(() => setNewlyEarned(null), 2400);
      }
      prevBestRef.current = json.bestStreak;

      setSummary(json);
    } catch {
      setErr('Could not load your streak.');
    } finally {
      setLoading(false);
    }
  }, []);

  // 1) Fetch once when the component mounts
  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  // 2) Fetch again every time the screen gains focus
  useFocusEffect(useCallback(() => { fetchSummary(); }, [fetchSummary]));

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSummary();
    setRefreshing(false);
  };

  // Flame idle animation
  const flameAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(flameAnim, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(flameAnim, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const flameScale = flameAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const flameOpacity = flameAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  const best = summary?.bestStreak ?? 0;
  const current = summary?.currentStreak ?? 0;

  const earned = useMemo(() => BADGE_TIERS.filter(t => isEarned(best, t)), [best]);

  // Collapsible “All badges”
  const [showAll, setShowAll] = useState(false);
  const collapse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(collapse, { toValue: showAll ? 1 : 0, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [showAll]);
  const maxH = collapse.interpolate({ inputRange: [0, 1], outputRange: [0, 1000] });
  const chevronRot = collapse.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: spacing(2), paddingBottom: spacing(8) }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <TopBar title="Streaks" subtitle="Consistency made simple" />

      {/* Earned badges first */}
      <Card title="Your badges">
        {!!(newlyEarned?.length) && <Celebration colors={colors} tiers={newlyEarned} />}
        {earned.length === 0 && !loading ? (
          <Text style={{ color: colors.muted }}>No badges yet—keep the flame going 🔥</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {earned.map(tier => <EarnedBadge key={`earned-${tier}`} colors={colors} tier={tier} />)}
          </View>
        )}
      </Card>

      {/* Hero */}
      <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ color: colors.muted, fontWeight: '700' }}>Current Streak</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <Animated.View style={{ transform: [{ scale: flameScale }], opacity: flameOpacity }}>
                <Flame size={28} color={colors.primary} />
              </Animated.View>
              <Text style={{ color: colors.text, fontSize: 36, fontWeight: '900' }}>
                {loading ? '—' : `${current} days`}
              </Text>
            </View>
            <Text style={{ color: colors.muted, marginTop: 6 }}>
              Best streak: <Text style={{ color: colors.text, fontWeight: '700' }}>{loading ? '—' : best}</Text> days
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <MiniMetric colors={colors} label="Last 7"  value={`${summary?.hits7 ?? 0} / 7`} />
            <MiniMetric colors={colors} label="Last 30" value={`${summary?.hits30 ?? 0} / 30`} />
          </View>
        </View>
      </View>

      {/* Heatmap */}
      <Card title="Consistency grid">
        <Heatmap colors={colors} days={summary?.days} />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
          Darker = closer to your calorie goal ({summary?.goals.caloriesKcal ?? '—'} kcal).
        </Text>
      </Card>

      {/* All badges (toggle) */}
      <Card
        title="All badges"
        action={
          <TouchableOpacity onPress={() => setShowAll(s => !s)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{showAll ? 'Hide' : 'Show'}</Text>
            <Animated.View style={{ transform: [{ rotate: chevronRot }] }}>
              <ChevronDown size={16} color={colors.primary} />
            </Animated.View>
          </TouchableOpacity>
        }
      >
        <Animated.View style={{ overflow: 'hidden', maxHeight: maxH }}>
          <View style={{ gap: 12, paddingTop: 6 }}>
            {BADGE_TIERS.map(tier => (
              <BadgeRow key={`all-${tier}`} colors={colors} tier={tier} best={best} current={current} />
            ))}
          </View>
        </Animated.View>
      </Card>

      {!!err && <Text style={{ color: colors.muted, marginTop: spacing(1) }}>{err}</Text>}
    </ScrollView>
  );
}

/* ------- UI bits ------- */
function MiniMetric({ colors, label, value }: { colors: any; label: string; value: string }) {
  return (
    <View style={{ alignItems: 'flex-end', marginBottom: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{value}</Text>
    </View>
  );
}
function EarnedBadge({ colors, tier }: { colors: any; tier: number }) {
  return (
    <View style={[styles.earned, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.earnedIcon, { backgroundColor: colors.surfaceElev }]}>
        {tier >= 30 ? <Trophy size={18} color={colors.primary} /> : <Award size={18} color={colors.primary} />}
      </View>
      <Text style={{ color: colors.text, fontWeight: '800' }}>{tier}-day</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>Completed 🎉</Text>
    </View>
  );
}
function BadgeRow({ colors, tier, best, current }: { colors: any; tier: number; best: number; current: number }) {
  const earned = isEarned(best, tier);
  const value = clamp(current, 0, tier);
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pct = tier === 0 ? 0 : value / tier;
    Animated.timing(w, { toValue: pct, duration: 400, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, tier]);
  const barW = w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  const Icon = tier >= 30 ? Trophy : Award;

  return (
    <View style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={[styles.badgeIcon, { backgroundColor: colors.surfaceElev }]}>
          <Icon size={18} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{tier}-day streak</Text>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{earned ? `Completed 🎉` : `${value} / ${tier} days`}</Text>
        </View>
      </View>
      {!earned && (
        <View style={{ height: 10, backgroundColor: colors.surfaceElev, borderRadius: 999, overflow: 'hidden', marginTop: 12 }}>
          <Animated.View style={{ height: 10, width: barW, backgroundColor: colors.primary }} />
        </View>
      )}
    </View>
  );
}
function Celebration({ colors, tiers }: { colors: any; tiers: number[] }) {
  const scale = useRef(new Animated.Value(0.9)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
    ]).start();
  }, []);
  return (
    <Animated.View
      style={[
        styles.celebrate,
        { backgroundColor: colors.surfaceElev, borderColor: colors.border, transform: [{ scale }], opacity }
      ]}
    >
      <View style={[styles.celebrateIcon, { backgroundColor: colors.surface }]}>
        <Trophy size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>New badge unlocked!</Text>
        <Text style={{ color: colors.muted, marginTop: 2 }}>{tiers.map(t => `${t}-day`).join(', ')} streak</Text>
      </View>
      <Text style={{ fontSize: 18 }}>🎉</Text>
    </Animated.View>
  );
}

/* Heatmap */
function Heatmap({ colors, days }: { colors: any; days?: StreakDay[] }) {
  const grid = useMemo(() => {
    const view = days ?? [];
    const cols: StreakDay[][] = [];
    for (let i = 0; i < view.length; i += 7) cols.push(view.slice(i, i + 7));
    return cols;
  }, [days]);

  const palette = useMemo(() => {
    const mixHex = (a: string, b: string, t: number) => {
      const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
      const ra = (pa >> 16) & 255, ga = (pa >> 8) & 255, ba = pa & 255;
      const rb = (pb >> 16) & 255, gb = (pb >> 8) & 255, bb = pb & 255;
      const r = Math.round(ra + (rb - ra) * t);
      const g = Math.round(ga + (gb - ga) * t);
      const b2 = Math.round(ba + (bb - ba) * t);
      return `#${((1 << 24) + (r << 16) + (g << 8) + b2).toString(16).slice(1)}`;
    };
    return [0, 1, 2, 3, 4].map(l => (l === 0 ? colors.surfaceElev : mixHex(colors.surfaceElev, colors.primary, l / 4)));
  }, [colors]);

  if (!days) {
    return (
      <View style={{ flexDirection: 'row', gap: 6, paddingVertical: 8 }}>
        {Array.from({ length: 12 }).map((_, c) => (
          <View key={c} style={{ gap: 6 }}>
            {Array.from({ length: 7 }).map((__, r) => (
              <View key={`${c}-${r}`} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: colors.surfaceElev }} />
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 8, paddingRight: 4 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {grid.map((week, wi) => (
          <View key={wi} style={{ gap: 6 }}>
            {week.map((d, di) => (
              <View
                key={`${wi}-${di}`}
                accessibilityLabel={`Day ${d.date} ${d.hit ? 'completed' : 'missed'}`}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  backgroundColor: palette[d.score],
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/* Styles */
const styles = StyleSheet.create({
  hero: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  earned: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    minWidth: 110,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  earnedIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badge: { borderWidth: 1, borderRadius: 16, padding: 12 },
  badgeIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  celebrate: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  celebrateIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
