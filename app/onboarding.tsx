// app/onboarding.tsx
import FloatingThemeToggle from '@/components/FloatingThemeToggle';
import { useTheme } from '@/theme';
import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API } from '../src/lib/api';

type Units = 'metric' | 'imperial';
type Goal = 'gain' | 'lose' | 'maintain';
type Errors = { age?: string; weight?: string; height?: string; tz?: string };

export default function Onboarding() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Defaults
  const defaultTz = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
    catch { return 'UTC'; }
  }, []);

  const [units, setUnits] = useState<Units>('metric');
  const [age, setAge] = useState('25');
  const [weight, setWeight] = useState('70');
  const [heightCm, setHeightCm] = useState('175');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [goal, setGoal] = useState<Goal>('maintain');
  const [tz, setTz] = useState(defaultTz);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  // Time zones
  const fallbackZones = useMemo(
    () =>
      [
        'UTC','Africa/Casablanca','Europe/London','Europe/Paris','Europe/Berlin','Europe/Madrid','Europe/Rome','Europe/Amsterdam','Europe/Zurich',
        'Europe/Stockholm','Europe/Athens','Europe/Istanbul','America/New_York','America/Chicago','America/Denver','America/Los_Angeles',
        'Asia/Dubai','Asia/Kolkata','Asia/Tokyo','Asia/Seoul','Asia/Singapore','Australia/Sydney'
      ].sort(),
    []
  );
  const allZones = useMemo(() => {
    try {
      const fn = (Intl as any).supportedValuesOf;
      if (typeof fn === 'function') {
        const list = fn.call(Intl, 'timeZone');
        if (Array.isArray(list) && list.length) return list as string[];
      }
    } catch {}
    return fallbackZones;
  }, [fallbackZones]);

  // TZ bottom sheet
  const [tzOpen, setTzOpen] = useState(false);
  const [tzQuery, setTzQuery] = useState('');
  const tzMatches = useMemo(
    () => allZones.filter(z => z.toLowerCase().includes(tzQuery.toLowerCase())),
    [allZones, tzQuery]
  );
  const sheetY = useRef(new Animated.Value(400)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  const openTzSheet = () => {
    setTzOpen(true);
    Animated.parallel([
      Animated.timing(sheetY, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  };
  const closeTzSheet = () => {
    Animated.parallel([
      Animated.timing(sheetY, { toValue: 400, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start(() => setTzOpen(false));
  };

  // Validation
  const toNum = (s: string) => {
    const n = Number(String(s).replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const validate = (): boolean => {
    const next: Errors = {};
    const nAge = Math.round(toNum(age));
    if (nAge < 5) next.age = "Age looks a bit tiny. Unless you're a toddler with a smartphone, try 5–120.";
    else if (nAge > 120) next.age = "We love longevity, but 120+ would put you in a record book. Try a realistic age.";

    const nW = toNum(weight);
    if (units === 'metric') {
      if (nW < 20) next.weight = "That's lighter than a golden retriever. Double-check kg vs lb?";
      else if (nW > 400) next.weight = "Our scale taps out near 400 kg. Maybe units are flipped?";
    } else {
      if (nW < 44) next.weight = "Under 44 lb? That's cat territory. Check units.";
      else if (nW > 880) next.weight = "880 lb+ is beyond our calculator’s comfort zone.";
    }

    const cm = units === 'metric'
      ? toNum(heightCm)
      : (toNum(heightFt) * 12 + toNum(heightIn)) * 2.54;
    if (cm < 80) next.height = "Smaller than a garden gnome (80 cm min). Check height & units.";
    else if (cm > 250) next.height = "Taller than most door frames (250 cm max). Check height & units.";

    if (!allZones.includes(tz)) next.tz = "We couldn't find that place on Earth. Use the picker to choose a real time zone.";

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const onContinue = async () => {
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const w = toNum(weight);
      const weightKg = units === 'metric' ? w : w * 0.45359237;
      const heightMeters =
        units === 'metric'
          ? toNum(heightCm) / 100
          : ((toNum(heightFt) * 12 + toNum(heightIn)) * 2.54) / 100;

      const payload = {
        units,
        age: Math.round(toNum(age)),
        weight: { value: w, unit: units === 'metric' ? 'kg' : 'lb', kg: weightKg },
        height:
          units === 'metric'
            ? { value: toNum(heightCm), unit: 'cm', meters: heightMeters }
            : { ft: toNum(heightFt), in: toNum(heightIn), meters: heightMeters },
        goal,
        timezone: tz,
      };

      await API.bootstrapUser(payload);
      router.replace('/(tabs)/home');
    } catch (e) {
      console.warn('bootstrap error', e);
      // non-blocking: still allow into the app for now
      router.replace('/(tabs)/home');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Floating theme toggle */}
      <View style={{ position: 'absolute', right: 12, top: insets.top + 8, zIndex: 50 }}>
        <FloatingThemeToggle />
      </View>

      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Let’s personalize Calgooo</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>We’ll use this to compute your daily targets.</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.select({ ios: 'padding', android: undefined })}>
        <FlatList
          data={[{ key: 'form' }]}
          keyExtractor={(i) => i.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 20 + insets.bottom + 96, gap: 16 }}
          renderItem={() => (
            <FormBody
              units={units}
              setUnits={setUnits}
              age={age}
              setAge={setAge}
              weight={weight}
              setWeight={setWeight}
              heightCm={heightCm}
              setHeightCm={setHeightCm}
              heightFt={heightFt}
              setHeightFt={setHeightFt}
              heightIn={heightIn}
              setHeightIn={setHeightIn}
              goal={goal}
              setGoal={setGoal}
              tz={tz}
              setTz={setTz}
              colors={colors}
              errors={errors}
              allZones={allZones}
              tzOpen={tzOpen}
              tzQuery={tzQuery}
              setTzQuery={setTzQuery}
              tzMatches={tzMatches}
              openTzSheet={openTzSheet}
              closeTzSheet={closeTzSheet}
              sheetY={sheetY}
              backdrop={backdrop}
            />
          )}
        />

        {/* Footer */}
        <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border, paddingBottom: 12 + insets.bottom }]}>
          <TouchableOpacity
            onPress={onContinue}
            activeOpacity={0.9}
            style={[styles.primaryBtn, { backgroundColor: colors.text, opacity: submitting ? 0.7 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="Continue to home"
            disabled={submitting}
          >
            <Text style={[styles.primaryTxt, { color: colors.bg }]}>{submitting ? 'Saving…' : 'Continue'}</Text>
          </TouchableOpacity>
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8, fontSize: 12 }}>You can edit this later in Profile.</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ------- factored form UI (unchanged visuals) ------- */
function FormBody(props: any) {
  const {
    units, setUnits, age, setAge, weight, setWeight,
    heightCm, setHeightCm, heightFt, setHeightFt, heightIn, setHeightIn,
    goal, setGoal, tz, setTz, colors, errors,
    allZones, tzOpen, tzQuery, setTzQuery, tzMatches,
    openTzSheet, closeTzSheet, sheetY, backdrop,
  } = props;

  return (
    <>
      <Section label="Units" colors={colors}>
        <Segmented
          value={units}
          options={[
            { label: 'EU (Metric)', value: 'metric' },
            { label: 'US (Imperial)', value: 'imperial' },
          ]}
          onChange={setUnits}
          colors={colors}
        />
      </Section>

      <Section label="Age" colors={colors}>
        <Field keyboardType="number-pad" value={age} onChangeText={setAge} placeholder="Age" suffix="yrs" colors={colors} error={errors.age} />
      </Section>

      <Section label="Weight" colors={colors}>
        <Field
          keyboardType="decimal-pad"
          value={weight}
          onChangeText={setWeight}
          placeholder={units === 'metric' ? 'Weight in kg' : 'Weight in lb'}
          suffix={units === 'metric' ? 'kg' : 'lb'}
          colors={colors}
          error={errors.weight}
        />
      </Section>

      {units === 'metric' ? (
        <Section label="Height" colors={colors}>
          <Field keyboardType="decimal-pad" value={heightCm} onChangeText={setHeightCm} placeholder="Height in cm" suffix="cm" colors={colors} error={errors.height} />
        </Section>
      ) : (
        <Section label="Height" colors={colors}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Field style={{ flex: 1 }} keyboardType="number-pad" value={heightFt} onChangeText={setHeightFt} placeholder="ft" suffix="ft" colors={colors} error={errors.height} />
            <Field style={{ flex: 1 }} keyboardType="number-pad" value={heightIn} onChangeText={setHeightIn} placeholder="in" suffix="in" colors={colors} />
          </View>
        </Section>
      )}

      <Section label="Goal" colors={colors}>
        <Chips
          value={goal}
          options={[
            { label: 'Lose', value: 'lose' },
            { label: 'Maintain', value: 'maintain' },
            { label: 'Gain', value: 'gain' },
          ]}
          onChange={setGoal}
          colors={colors}
        />
      </Section>

      <Section label="Time zone" colors={colors}>
        <Pressable
          onPress={openTzSheet}
          style={[
            styles.field,
            { backgroundColor: colors.surface, borderColor: errors.tz ? colors.danger : colors.border, flexDirection: 'row', justifyContent: 'space-between' },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Select time zone"
        >
          <Text style={{ color: colors.text, fontWeight: '700' }}>{tz}</Text>
          <Text style={{ color: colors.muted, fontWeight: '600' }}>Change</Text>
        </Pressable>
        {!!errors.tz && <Text style={{ color: colors.danger, marginTop: 6 }}>{errors.tz}</Text>}
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>Full IANA list. Use search to find yours.</Text>
      </Section>

      {/* TZ sheet backdrop */}
      <Animated.View
        pointerEvents={tzOpen ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFillObject as any, { backgroundColor: '#000', opacity: backdrop.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] }) }]}
      >
        <Pressable style={{ flex: 1 }} onPress={closeTzSheet} />
      </Animated.View>

      {/* TZ sheet */}
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: [{ translateY: sheetY }] }}>
        {tzOpen && (
          <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, maxHeight: 520, paddingBottom: 12 }}>
            <View style={{ alignItems: 'center', paddingVertical: 10 }}>
              <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
            </View>

            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 }}>
                <TextInput
                  value={tzQuery}
                  onChangeText={setTzQuery}
                  placeholder="Search time zones (e.g., Europe/Paris)"
                  placeholderTextColor={colors.muted}
                  style={{ flex: 1, color: colors.text, height: 44, fontWeight: '600' }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {!!tzQuery && (
                  <Pressable onPress={() => setTzQuery('')}>
                    <Text style={{ color: colors.muted, fontWeight: '800' }}>×</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <FlatList
              data={tzMatches}
              keyExtractor={(z) => z}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    setTz(item);
                    closeTzSheet();
                  }}
                  style={{ paddingHorizontal: 16, paddingVertical: 14 }}
                >
                  <Text style={{ color: colors.text, fontWeight: item === tz ? '800' : '600' }}>{item}</Text>
                  {item === tz && <Text style={{ color: colors.muted, fontSize: 12 }}>Selected</Text>}
                </Pressable>
              )}
              ListFooterComponent={<View style={{ height: 6 }} />}
              style={{ maxHeight: 420 }}
            />
          </View>
        )}
      </Animated.View>
    </>
  );
}

/* ------- tiny UI helpers (unchanged visuals) ------- */
function Section({ label, children, colors }: { label: string; children: React.ReactNode; colors: any }) {
  return (
    <View>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>{label}</Text>
      {children}
    </View>
  );
}
function Segmented({
  value, options, onChange, colors,
}: { value: string; options: { label: string; value: string }[]; onChange: (v: any) => void; colors: any }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, { backgroundColor: active ? colors.surfaceElev : colors.surface, borderColor: active ? colors.text : colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
function Chips({
  value, options, onChange, colors,
}: { value: string; options: { label: string; value: string }[]; onChange: (v: any) => void; colors: any }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.chip, { backgroundColor: active ? colors.surfaceElev : colors.surface, borderColor: active ? colors.text : colors.border }]}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
function Field({
  value, onChangeText, placeholder, keyboardType, suffix, colors, style, error,
  autoCapitalize, autoCorrect,
}: {
  value: string; onChangeText: (t: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad'; suffix?: string; colors: any; style?: any; error?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'; autoCorrect?: boolean;
}) {
  const borderColor = error ? colors.danger : colors.border;
  return (
    <View>
      <View style={[styles.field, { backgroundColor: colors.surface, borderColor }, style]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          keyboardType={keyboardType}
          style={[styles.input, { color: colors.text }]}
          accessibilityRole="text"
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
        />
        {!!suffix && <Text style={{ color: colors.muted, fontWeight: '700' }}>{suffix}</Text>}
      </View>
      {!!error && <Text style={{ color: colors.danger, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

/* ------- styles ------- */
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 16 },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 4 },
  segment: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  chip: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, height: 48 },
  input: { flex: 1, fontSize: 16, fontWeight: '600' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 12 },
  primaryBtn: { borderRadius: 16, alignItems: 'center', paddingVertical: 14 },
  primaryTxt: { fontWeight: '800', fontSize: 16 },
});
