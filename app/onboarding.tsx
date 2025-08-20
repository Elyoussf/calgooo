// app/onboarding.tsx
import FloatingThemeToggle from '@/components/FloatingThemeToggle';
import { useTheme } from '@/theme';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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

  // Form state
  const [units, setUnits] = useState<Units>('metric');
  const [age, setAge] = useState('25');
  // Weight/Height as strings to allow manual edit, but driven by sliders underneath
  const [weight, setWeight] = useState('70');      // kg or lb
  const [heightCm, setHeightCm] = useState('175'); // cm (if metric)
  const [heightFt, setHeightFt] = useState('5');   // if imperial
  const [heightIn, setHeightIn] = useState('9');   // if imperial
  const [goal, setGoal] = useState<Goal>('maintain');
  const [tz, setTz] = useState(defaultTz);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  // Time zones: prefer full IANA via supportedValuesOf; fallback to a broad set
  const fallbackZones = useMemo(
    () =>
      [
        // Broad, curated fallback (shortened for bundle size). On modern RN/Hermes we use the full IANA via supportedValuesOf below.
        'UTC','Africa/Abidjan','Africa/Cairo','Africa/Casablanca','Africa/Johannesburg','Africa/Lagos','Africa/Nairobi',
        'America/Anchorage','America/Bogota','America/Chicago','America/Denver','America/Los_Angeles','America/Mexico_City','America/New_York','America/Lima','America/Santiago','America/Sao_Paulo','America/Toronto',
        'Asia/Amman','Asia/Baghdad','Asia/Bangkok','Asia/Beirut','Asia/Dhaka','Asia/Dubai','Asia/Ho_Chi_Minh','Asia/Hong_Kong','Asia/Jakarta','Asia/Jerusalem','Asia/Karachi','Asia/Kathmandu','Asia/Kolkata','Asia/Kuala_Lumpur','Asia/Manila','Asia/Riyadh','Asia/Seoul','Asia/Shanghai','Asia/Singapore','Asia/Taipei','Asia/Tashkent','Asia/Tehran','Asia/Tokyo',
        'Australia/Adelaide','Australia/Brisbane','Australia/Perth','Australia/Sydney',
        'Europe/Amsterdam','Europe/Athens','Europe/Belgrade','Europe/Berlin','Europe/Brussels','Europe/Bucharest','Europe/Budapest','Europe/Copenhagen','Europe/Dublin','Europe/Helsinki','Europe/Istanbul','Europe/Kiev','Europe/Lisbon','Europe/London','Europe/Madrid','Europe/Minsk','Europe/Moscow','Europe/Oslo','Europe/Paris','Europe/Prague','Europe/Riga','Europe/Rome','Europe/Stockholm','Europe/Vienna','Europe/Warsaw','Europe/Zurich',
        'Pacific/Auckland','Pacific/Fiji','Pacific/Honolulu'
      ].sort(),
    []
  );
  const allZones = useMemo(() => {
    try {
      const fn = (Intl as any).supportedValuesOf;
      if (typeof fn === 'function') {
        const list = fn.call(Intl, 'timeZone');
        if (Array.isArray(list) && list.length) return list as string[]; // Full IANA list ✔️
      }
    } catch {}
    return fallbackZones; // broad fallback
  }, [fallbackZones]);

  // TZ bottom sheet
  const [tzOpen, setTzOpen] = useState(false);
  const [tzQuery, setTzQuery] = useState('');
  const tzMatches = useMemo(() => allZones.filter(z => z.toLowerCase().includes(tzQuery.toLowerCase())), [allZones, tzQuery]);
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

  // “Gradual” slider helpers
  const toNum = (s: string) => {
    const n = Number(String(s).replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  };

  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const kgToLb = (kg: number) => kg * 2.20462262;
  const lbToKg = (lb: number) => lb / 2.20462262;
  const cmToIn = (cm: number) => cm / 2.54;
  const inToCm = (inch: number) => inch * 2.54;

  // Ranges
  const weightMinKg = 30, weightMaxKg = 200;
  const weightMinLb = Math.round(kgToLb(weightMinKg)), weightMaxLb = Math.round(kgToLb(weightMaxKg));
  const heightMinCm = 120, heightMaxCm = 220;
  const heightMinIn = Math.round(cmToIn(heightMinCm)), heightMaxIn = Math.round(cmToIn(heightMaxCm));

  // Validation
  const validate = (): boolean => {
    const next: Errors = {};
    const nAge = Math.round(toNum(age));
    if (nAge < 5) next.age = 'Age 5–120';
    else if (nAge > 120) next.age = 'Age 5–120';

    const nW = toNum(weight);
    if (units === 'metric') {
      if (nW < weightMinKg || nW > weightMaxKg) next.weight = `${weightMinKg}–${weightMaxKg} kg`;
    } else {
      if (nW < weightMinLb || nW > weightMaxLb) next.weight = `${weightMinLb}–${weightMaxLb} lb`;
    }

    const cm = units === 'metric'
      ? toNum(heightCm)
      : inToCm((toNum(heightFt) * 12) + toNum(heightIn));
    if (cm < heightMinCm || cm > heightMaxCm) next.height = `${heightMinCm}–${heightMaxCm} cm`;

    if (!allZones.includes(tz)) next.tz = 'Pick a valid zone';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  // Submit
  const onContinue = async () => {
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const wRaw = toNum(weight);
      const weightKg = units === 'metric' ? wRaw : lbToKg(wRaw);
      const heightMeters =
        units === 'metric'
          ? toNum(heightCm) / 100
          : inToCm((toNum(heightFt) * 12) + toNum(heightIn)) / 100;

      const payload = {
        units,
        age: Math.round(toNum(age)),
        weight: { value: wRaw, unit: units === 'metric' ? 'kg' : 'lb' },
        height:
          units === 'metric'
            ? { value: Math.round(toNum(heightCm)), unit: 'cm' }
            : { ft: Math.round(toNum(heightFt)), in: Math.round(toNum(heightIn)), unit: 'imperial' },
        goal,
        timezone: tz,
      };

      // Save + get fabricated plan from server
      const resp = await API.bootstrapUser(payload); // expects /v1/users/bootstrap under the hood
      // Optionally show a tiny confirmation toast/sheet with returned plan
      // For now, go straight home:
      router.replace('/(tabs)/home');
    } catch (e) {
      console.warn('bootstrap error', e);
      router.replace('/(tabs)/home');
    } finally {
      setSubmitting(false);
    }
  };

  // Sync sliders when user toggles units
  useEffect(() => {
    if (units === 'metric') {
      // convert lb → kg ; in → cm
      const w = clamp(Math.round(lbToKg(toNum(weight))), weightMinKg, weightMaxKg);
      setWeight(String(w));
      const cm = clamp(Math.round(inToCm(toNum(heightFt) * 12 + toNum(heightIn))), heightMinCm, heightMaxCm);
      setHeightCm(String(cm));
    } else {
      const w = clamp(Math.round(kgToLb(toNum(weight))), weightMinLb, weightMaxLb);
      setWeight(String(w));
      const totalIn = clamp(Math.round(cmToIn(toNum(heightCm))), heightMinIn, heightMaxIn);
      setHeightFt(String(Math.floor(totalIn / 12)));
      setHeightIn(String(totalIn % 12));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* floating theme toggle */}
      <View style={{ position: 'absolute', right: 12, top: insets.top + 8, zIndex: 50 }}>
        <FloatingThemeToggle />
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
              // Ranges
              weightMinKg={weightMinKg}
              weightMaxKg={weightMaxKg}
              weightMinLb={weightMinLb}
              weightMaxLb={weightMaxLb}
              heightMinCm={heightMinCm}
              heightMaxCm={heightMaxCm}
              heightMinIn={heightMinIn}
              heightMaxIn={heightMaxIn}
              // utils
              clamp={clamp}
              inToCm={inToCm}
              cmToIn={cmToIn}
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
          <Text style={{ color: colors.muted, textAlign: 'center', marginTop: 8, fontSize: 12 }}>Edit later in Profile.</Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ------------------- Form Body ------------------- */
function FormBody(props: any) {
  const {
    units, setUnits, age, setAge, weight, setWeight,
    heightCm, setHeightCm, heightFt, setHeightFt, heightIn, setHeightIn,
    goal, setGoal, tz, setTz, colors, errors,
    allZones, tzOpen, tzQuery, setTzQuery, tzMatches,
    openTzSheet, closeTzSheet, sheetY, backdrop,
    weightMinKg, weightMaxKg, weightMinLb, weightMaxLb,
    heightMinCm, heightMaxCm, heightMinIn, heightMaxIn,
    clamp, inToCm, cmToIn,
  } = props;

  // manual edit toggles
  const [editW, setEditW] = useState(false);
  const [editH, setEditH] = useState(false);

  // animated pulse for active bars
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ])
    ).start();
  }, []);
  const pulseOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.35] });

  // helpers for bar taps/drags
  const onBarSet = (pct: number, kind: 'w' | 'h') => {
    if (kind === 'w') {
      if (units === 'metric') {
        const v = Math.round((weightMinKg + (weightMaxKg - weightMinKg) * pct));
        setWeight(String(v));
      } else {
        const v = Math.round((weightMinLb + (weightMaxLb - weightMinLb) * pct));
        setWeight(String(v));
      }
    } else {
      if (units === 'metric') {
        const v = Math.round((heightMinCm + (heightMaxCm - heightMinCm) * pct));
        setHeightCm(String(v));
      } else {
        const totalIn = Math.round((heightMinIn + (heightMaxIn - heightMinIn) * pct));
        setHeightFt(String(Math.floor(totalIn / 12)));
        setHeightIn(String(totalIn % 12));
      }
    }
  };

  return (
    <>
      {/* Units */}
      <Section colors={colors}>
        <Segmented
          value={units}
          options={[
            { label: 'Metric', value: 'metric' },
            { label: 'US', value: 'imperial' },
          ]}
          onChange={setUnits}
          colors={colors}
        />
      </Section>

      {/* Age (minimal label) */}
      <Section colors={colors}>
        <TinyLabel colors={colors}>Age</TinyLabel>
        <Field
          keyboardType="number-pad"
          value={age}
          onChangeText={setAge}
          placeholder="Age"
          colors={colors}
          error={errors.age}
        />
      </Section>

      {/* Weight – gradual bar + manual toggle */}
      <Section colors={colors}>
        <TinyLabel colors={colors}>Weight</TinyLabel>
        <GradualBar
          colors={colors}
          valueLabel={`${weight} ${units === 'metric' ? 'kg' : 'lb'}`}
          min={units === 'metric' ? weightMinKg : weightMinLb}
          max={units === 'metric' ? weightMaxKg : weightMaxLb}
          value={Number(weight)}
          onSetPct={(pct) => onBarSet(pct, 'w')}
          pulseOpacity={pulseOpacity}
        />
        <InlineEdit
          colors={colors}
          editing={editW}
          setEditing={setEditW}
          value={weight}
          setValue={setWeight}
          keyboardType="decimal-pad"
          suffix={units === 'metric' ? 'kg' : 'lb'}
          error={errors.weight}
        />
      </Section>

      {/* Height – gradual bar + manual toggle (cm or ft/in) */}
      <Section colors={colors}>
        <TinyLabel colors={colors}>Height</TinyLabel>
        {units === 'metric' ? (
          <>
            <GradualBar
              colors={colors}
              valueLabel={`${heightCm} cm`}
              min={heightMinCm}
              max={heightMaxCm}
              value={Number(heightCm)}
              onSetPct={(pct) => onBarSet(pct, 'h')}
              pulseOpacity={pulseOpacity}
            />
            <InlineEdit
              colors={colors}
              editing={editH}
              setEditing={setEditH}
              value={heightCm}
              setValue={setHeightCm}
              keyboardType="number-pad"
              suffix="cm"
              error={errors.height}
            />
          </>
        ) : (
          <>
            <GradualBar
              colors={colors}
              valueLabel={`${heightFt}′ ${heightIn}″`}
              min={heightMinIn}
              max={heightMaxIn}
              value={Math.round(cmToIn(inToCm((Number(heightFt) * 12) + Number(heightIn))))}
              onSetPct={(pct) => onBarSet(pct, 'h')}
              pulseOpacity={pulseOpacity}
            />
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
              <Field style={{ flex: 1 }} keyboardType="number-pad" value={heightFt} onChangeText={setHeightFt} placeholder="ft" colors={colors} />
              <Field style={{ flex: 1 }} keyboardType="number-pad" value={heightIn} onChangeText={setHeightIn} placeholder="in" colors={colors} error={errors.height} />
            </View>
          </>
        )}
      </Section>

      {/* Goal */}
      <Section colors={colors}>
        <TinyLabel colors={colors}>Goal</TinyLabel>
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

      {/* Time zone (max coverage via IANA list) */}
      <Section colors={colors}>
        <TinyLabel colors={colors}>Time zone</TinyLabel>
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
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>Full IANA list when supported.</Text>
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

/* ------------------- UI helpers ------------------- */
function TinyLabel({ children, colors }: { children: React.ReactNode; colors: any }) {
  return <Text style={{ color: colors.muted, fontWeight: '700', marginBottom: 6 }}>{children}</Text>;
}

function Section({ children, colors }: { children: React.ReactNode; colors: any }) {
  return <View style={{ marginBottom: 12 }}>{children}</View>;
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
  value, onChangeText, placeholder, keyboardType, colors, style, error, suffix,
}: {
  value: string; onChangeText: (t: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad'; colors: any; style?: any; error?: string; suffix?: string;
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
        />
        {!!suffix && <Text style={{ color: colors.muted, fontWeight: '700' }}>{suffix}</Text>}
      </View>
      {!!error && <Text style={{ color: colors.danger, marginTop: 6 }}>{error}</Text>}
    </View>
  );
}

/* Gradual “progress bar” with ticks + thumb + label */
function GradualBar({
  colors, min, max, value, onSetPct, valueLabel, pulseOpacity,
}: {
  colors: any; min: number; max: number; value: number; onSetPct: (pct: number) => void; valueLabel: string; pulseOpacity: Animated.AnimatedInterpolation<string | number>;
}) {
  const barRef = useRef<View>(null);
  const [w, setW] = useState(0);
  const pct = max === min ? 0 : (value - min) / (max - min);

  const onPress = (e: any) => {
    if (!barRef.current) return;
    const x = e.nativeEvent.locationX || 0;
    onSetPct(Math.max(0, Math.min(1, x / Math.max(1, w))));
  };

  // ticks (graduals)
  const ticks = 8;
  return (
    <View>
      <View
        ref={barRef}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderMove={onPress}
        onResponderRelease={onPress}
        onResponderGrant={onPress}
        style={{ height: 28, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}
      >
        {/* fill */}
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: colors.surfaceElev }} />
        {/* pulse highlight over the fill for subtle motion */}
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct * 100}%`, backgroundColor: colors.primary, opacity: pulseOpacity }} />
        {/* ticks */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
          {Array.from({ length: ticks + 1 }).map((_, i) => (
            <View key={i} style={{ width: 1, backgroundColor: colors.border, opacity: 0.5, marginLeft: i === 0 ? 0 : (i === ticks ? -1 : 0), flexGrow: 1 }} />
          ))}
        </View>
        {/* thumb */}
        <View style={{ position: 'absolute', left: Math.max(6, Math.min(w - 6, pct * w)), top: 4 }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.text }} />
        </View>
      </View>
      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 8 }}>{valueLabel}</Text>
    </View>
  );
}

/* Inline manual toggle + field */
function InlineEdit({
  colors, editing, setEditing, value, setValue, keyboardType, suffix, error,
}: any) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
      {!editing ? (
        <TouchableOpacity onPress={() => setEditing(true)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          <Text style={{ color: colors.muted, fontWeight: '700' }}>Enter manually</Text>
        </TouchableOpacity>
      ) : (
        <>
          <View style={{ flex: 1 }}>
            <Field value={value} onChangeText={setValue} keyboardType={keyboardType} colors={colors} error={error} suffix={suffix} />
          </View>
          <TouchableOpacity onPress={() => setEditing(false)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
            <Text style={{ color: colors.muted, fontWeight: '700' }}>Done</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

/* ------------------- styles ------------------- */
const styles = StyleSheet.create({
  container: { flex: 1 },
  segment: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  chip: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  field: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, height: 48 },
  input: { flex: 1, fontSize: 16, fontWeight: '600' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 12 },
  primaryBtn: { borderRadius: 16, alignItems: 'center', paddingVertical: 14 },
  primaryTxt: { fontWeight: '800', fontSize: 16 },
});
