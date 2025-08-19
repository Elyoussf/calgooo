// app/(tabs)/streaks.tsx
import Card from '@/components/Card';
import TopBar from '@/components/TopBar';
import { useTheme } from '@/theme';
import { Award, Flame, Target, Trophy } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

/** --- Types --- */
type Plan = 'gain' | 'lose' | 'maintain';
type Day = { date: string; hit: boolean; score: number }; // score 0..4 for heatmap intensity
type Badge = {
  id: string;
  title: string;
  desc: string;
  plan: Plan | 'any';
  targetDays: number;     // streak threshold
  icon: 'trophy' | 'award';
};

/** --- Helpers --- */
const fmtPct = (n: number) => `${Math.round(n * 100)}%`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function mixHex(a: string, b: string, t: number) {
  // tiny hex color mixer (#RRGGBB only)
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ra = (pa >> 16) & 255, ga = (pa >> 8) & 255, ba = pa & 255;
  const rb = (pb >> 16) & 255, gb = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ra + (rb - ra) * t);
  const g = Math.round(ga + (gb - ga) * t);
  const b2 = Math.round(ba + (bb - ba) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b2).toString(16).slice(1)}`;
}

/** --- Fake data seed (replace with real) --- */
function seedDays(count = 84): Day[] {
  const today = new Date();
  const out: Day[] = [];
  let streak = 0;
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    // deterministic-ish fake adherence
    const good = Math.random() > 0.25 || i < 7; // recent days look good
    streak = good ? streak + 1 : 0;
    const score = good ? clamp(Math.floor(Math.random() * 4) + 1, 1, 4) : 0;
    out.push({ date: d.toISOString().slice(0, 10), hit: good, score });
  }
  return out;
}

/** --- Screen --- */
export default function Streaks() {
  const { colors, spacing, radius } = useTheme();

  // TODO: wire real plan from user data / store
  const currentPlan: Plan = 'gain';

  // heatmap days (last 12 weeks)
  const [days, setDays] = useState<Day[]>(() => seedDays(84));

  // compute streaks/adherence
  const { currentStreak, bestStreak, adherence7 } = useMemo(() => {
    let best = 0, cur = 0; 
    days.forEach((d) => {
      if (d.hit) { cur++; best = Math.max(best, cur); } else { cur = 0; }
    });
    const last7 = days.slice(-7);
    const hit7 = last7.filter(d => d.hit).length;
    return { currentStreak: cur, bestStreak: best, adherence7: hit7 / 7 };
  }, [days]);

  /** ----- Plan-aware badges & progress ----- */
  const badges: Badge[] = useMemo(() => ([
    { id:'b1', title:'Protein Pro',     desc:'Hit your protein target daily', plan:'gain',     targetDays: 7,  icon:'trophy' },
    { id:'b2', title:'Lean Machine',    desc:'Protein streak of 14 days',     plan:'gain',     targetDays: 14, icon:'award'  },
    { id:'b3', title:'Calorie Ninja',   desc:'Stay under daily calories',     plan:'lose',     targetDays: 7,  icon:'trophy' },
    { id:'b4', title:'Cutting Edge',    desc:'Under-cal streak of 14 days',   plan:'lose',     targetDays: 14, icon:'award'  },
    { id:'b5', title:'Consistency King',desc:'Any plan: no misses',           plan:'any',      targetDays: 7,  icon:'trophy' },
    { id:'b6', title:'Marathon Mindset',desc:'30 days no excuses',            plan:'any',      targetDays: 30, icon:'award'  },
  ]), []);

  const relevant = badges.filter(b => b.plan === currentPlan || b.plan === 'any');

  // progress anim for each badge
  const progressAnims = useRef(Object.fromEntries(relevant.map(b => [b.id, new Animated.Value(0)]))).current;
  useEffect(() => {
    relevant.forEach(b => {
      const pct = clamp(currentStreak / b.targetDays, 0, 1);
      Animated.timing(progressAnims[b.id], { toValue: pct, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    });
  }, [currentStreak, relevant]);

  /** ----- Confetti (emoji) when crossing a threshold ----- */
  const [justWon, setJustWon] = useState<string | null>(null);
  const confetti = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!justWon) return;
    confetti.setValue(0);
    Animated.timing(confetti, { toValue: 1, duration: 1200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => setJustWon(null));
  }, [justWon]);

  /** ----- Log today (optimistic) ----- */
  const onLogToday = () => {
    const today = new Date().toISOString().slice(0, 10);
    // if today already logged, toggle off for demo
    const idx = days.findIndex(d => d.date === today);
    if (idx >= 0) {
      const copy = [...days];
      copy[idx] = { ...copy[idx], hit: !copy[idx].hit, score: copy[idx].hit ? 0 : 3 };
      setDays(copy);
    } else {
      // append today
      setDays(prev => [...prev.slice(1), { date: today, hit: true, score: 3 }]);
    }

    // check if we crossed any thresholds
    const newStreak = (() => {
      let s = 0;
      const all = idx >= 0 ? days.map((d, i) => (i === idx ? { ...d, hit: !d.hit } : d)) : [...days.slice(1), { date: today, hit: true, score: 3 }];
      for (let i = all.length - 1; i >= 0; i--) { if (all[i].hit) s++; else break; }
      return s;
    })();

    const hitBadge = relevant.find(b => newStreak === b.targetDays);
    if (hitBadge) setJustWon(hitBadge.id);
  };

  /** ----- Heatmap grid (GitHub-ish) ----- */
  const Heatmap = () => {
    // 12 weeks → 12 columns x 7 rows
    const weeks = 12;
    const start = days.length - weeks * 7;
    const view = days.slice(start);
    const cols: Day[][] = [];
    for (let c = 0; c < weeks; c++) cols.push(view.slice(c * 7, c * 7 + 7));

    const levels = [0, 1, 2, 3, 4];
    const palette = levels.map(l => l === 0 ? colors.surfaceElev : mixHex(colors.surfaceElev, colors.primary, l / 4));

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: spacing(1), paddingRight: spacing(1) }}>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {cols.map((week, wi) => (
            <View key={wi} style={{ gap: 6 }}>
              {week.map((d, di) => (
                <View
                  key={`${wi}-${di}`}
                  accessibilityLabel={`Day ${d.date} ${d.hit ? 'completed' : 'missed'}`}
                  style={{
                    width: 14, height: 14, borderRadius: 4,
                    backgroundColor: palette[d.score],
                    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
                  }}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    );
  };

  /** ----- Badge row component ----- */
  const BadgeRow = ({ badge }: { badge: Badge }) => {
    const a = progressAnims[badge.id] as Animated.Value;
    const pctText = a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
    const barW = a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

    const remain = Math.max(0, badge.targetDays - currentStreak);
    const close = remain === 0;

    return (
      <View style={[styles.badgeRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[styles.badgeIcon, { backgroundColor: colors.surfaceElev }]}>
            {badge.icon === 'trophy' ? <Trophy size={18} color={colors.primary} /> : <Award size={18} color={colors.primary} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{badge.title}</Text>
            <Text style={{ color: colors.muted, marginTop: 2 }}>{badge.desc}</Text>
          </View>
        </View>

        <View style={{ height: 10, backgroundColor: colors.surfaceElev, borderRadius: 999, overflow: 'hidden', marginTop: 12 }}>
          <Animated.View style={{ height: 10, width: barW, backgroundColor: colors.primary }} />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>0</Text>
          <Animated.Text style={{ color: colors.muted, fontSize: 12 }}>{pctText}</Animated.Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{badge.targetDays}d</Text>
        </View>

        <Text style={{ color: close ? colors.success : colors.muted, marginTop: 8, fontWeight: '700' }}>
          {close ? 'Badge ready! Log today to claim 🎉' :
           remain <= 3 ? `So close — ${remain} day${remain>1?'s':''} left!` :
           `Keep going — ${remain} days to go`}
        </Text>
      </View>
    );
  };

  /** ----- Flame pulse anim ----- */
  const flame = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(flame, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(flame, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const flameScale = flame.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const flameOpacity = flame.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] });

  /** ----- Render ----- */
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing(2), paddingBottom: spacing(8) }}>
      <TopBar title="Streaks" subtitle="Keep it going 🔥" />

      {/* Hero: current streak */}
      <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ color: colors.muted, fontWeight: '700' }}>Current Streak</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
              <Animated.View style={{ transform: [{ scale: flameScale }], opacity: flameOpacity }}>
                <Flame size={28} color={colors.primary} />
              </Animated.View>
              <Text style={{ color: colors.text, fontSize: 36, fontWeight: '900' }}>{currentStreak} days</Text>
            </View>
            <Text style={{ color: colors.muted, marginTop: 6 }}>Best: {bestStreak} days</Text>
          </View>

          <Pressable
            onPress={onLogToday}
            style={({ pressed }) => [
              styles.logBtn,
              { backgroundColor: colors.text, opacity: pressed ? 0.9 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Log today as completed"
            hitSlop={8}
          >
            <Text style={{ color: colors.bg, fontWeight: '800' }}>I did today</Text>
          </Pressable>
        </View>

        {/* adherence chip */}
        <View style={[styles.chipRow, { marginTop: 14 }]}>
          <View style={[styles.chip, { backgroundColor: colors.surfaceElev }]}>
            <Target size={14} color={colors.success} />
            <Text style={{ color: colors.muted, fontWeight: '700', marginLeft: 6 }}>
              7-day adherence: <Text style={{ color: colors.text }}>{fmtPct(adherence7)}</Text>
            </Text>
          </View>
        </View>
      </View>

      {/* GitHub-style heatmap */}
      <Card title="Your consistency grid">
        <Heatmap />
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
          Darker = more “on-target” days. Tap “I did today” to keep the flame alive.
        </Text>
      </Card>

      {/* Plan-aware badges */}
      <Card title="Badges on your path">
        <Text style={{ color: colors.muted, marginBottom: 12 }}>
          Plan: <Text style={{ color: colors.text, fontWeight: '800', textTransform: 'capitalize' }}>{currentPlan}</Text>
        </Text>
        <View style={{ gap: 12 }}>
          {relevant.map((b) => <BadgeRow key={b.id} badge={b} />)}
        </View>
      </Card>

      {/* Confetti overlay when a badge threshold hits */}
      {justWon && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {Array.from({ length: 12 }).map((_, i) => {
            const drop = confetti.interpolate({ inputRange: [0, 1], outputRange: [-50, 600] });
            const drift = confetti.interpolate({ inputRange: [0, 1], outputRange: [0, (i % 2 === 0 ? 1 : -1) * 60] });
            const opacity = confetti.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 1, 0] });
            return (
              <Animated.Text
                key={i}
                style={{
                  position: 'absolute',
                  left: 20 + (i * 28) % 300,
                  top: -20,
                  transform: [{ translateY: drop }, { translateX: drift }, { rotate: `${(i * 37) % 360}deg` }],
                  opacity,
                  fontSize: 24,
                }}
              >
                {['🎉','✨','🏆','🔥','💪','🥇'][i % 6]}
              </Animated.Text>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

/** --- Styles --- */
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
  logBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },

  badgeRow: { borderWidth: 1, borderRadius: 16, padding: 12 },
  badgeIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
