import { useTheme } from '@/theme';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Activity, Camera as CameraIcon, Image as ImageIcon, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet as RNStyleSheet,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { API } from '../../src/lib/api';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Macro = { calories: number; protein: number; carbs: number; fat: number; fiber: number };
type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type Mode = 'chooser' | 'camera' | 'review';

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function Home() {
  const insets = useSafeAreaInsets();
  const { height: WINDOW_H } = useWindowDimensions();
  const { colors } = useTheme();

  // ---------- Sheet sizing ----------
  const TAB_BAR_APPROX = 56;
  const FULL_SHEET = useMemo(
    () => Math.round(Math.min(WINDOW_H * 0.92, WINDOW_H - (TAB_BAR_APPROX + insets.bottom + 12))),
    [WINDOW_H, insets.bottom]
  );
  const CHOOSER_SHEET = Math.round(220 + insets.bottom);
  const getOpenY = (h: number) => WINDOW_H - h;

  const transY = useRef(new Animated.Value(WINDOW_H + 40)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  const [sheetVisible, setSheetVisible] = useState(false);
  const [activeHeight, setActiveHeight] = useState(CHOOSER_SHEET);

  const openSheetTo = (h: number) => {
    setActiveHeight(h);
    setSheetVisible(true);
    Animated.parallel([
      Animated.timing(transY, { toValue: getOpenY(h), duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  };
  const closeSheet = () => {
    Animated.parallel([
      Animated.timing(transY, { toValue: WINDOW_H + 40, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      setSheetVisible(false);
      setMode('chooser');
      setBusy(false);
      setLocalPhoto(null);
      setServerPhotoUrl(null);
      setSuggestions([]);
      setSelectedId(null);
      setMealType('Breakfast');
      setEdit({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
      setAnalyzeError(null);
    });
  };

  // ---------- Today data from server ----------
  const [meals, setMeals] = useState<{
    id: string; type: MealType; title: string; imageAbsoluteUrl?: string | null;
    macros: { caloriesKcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number };
    createdAt: string;
  }[]>([]);
  const [totals, setTotals] = useState<Macro>({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchToday = async () => {
    try {
      setLoading(true);
      const r = await API.getMeals(todayISO());
      setMeals(r.items);
      setTotals({
        calories: r.totals.caloriesKcal,
        protein: r.totals.proteinG,
        carbs: r.totals.carbsG,
        fat: r.totals.fatG,
        fiber: r.totals.fiberG,
      });
    } catch (e) {
      console.warn('getMeals error', e);
      setMeals([]);
      setTotals({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { fetchToday(); }, []);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchToday();
    setRefreshing(false);
  };

  // ---------- Rings animation ----------
  const ringAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    ringAnim.setValue(0);
    Animated.timing(ringAnim, { toValue: 1, duration: 1200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [totals]);

  // ---------- Camera / Library ----------
  const [perm, requestPerm] = useCameraPermissions();
  const camRef = useRef<CameraView>(null);
  const [mode, setMode] = useState<Mode>('chooser');
  const [busy, setBusy] = useState(false);
  const [localPhoto, setLocalPhoto] = useState<{ uri?: string } | null>(null);
  const [serverPhotoUrl, setServerPhotoUrl] = useState<string | null>(null);

  const openChooser = () => { setMode('chooser'); openSheetTo(CHOOSER_SHEET); };
  const ensureCamera = async () => {
    if (!perm?.granted) { const r = await requestPerm(); if (!r.granted) return; }
    setMode('camera'); openSheetTo(FULL_SHEET);
  };
  const pickFromLibrary = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!res.canceled && res.assets?.length) {
      const fileUri = res.assets[0].uri!;
      setLocalPhoto({ uri: fileUri });
      await runAnalyze(fileUri, 'Library');
    }
  };
  const takePhoto = async () => {
    if (!camRef.current) return;
    try {
      setBusy(true);
      const p = await camRef.current.takePictureAsync({ quality: 0.8 } as any);
      setLocalPhoto({ uri: p.uri! });
      await runAnalyze(p.uri!, 'Camera');
    } catch (e) {
      console.log('takePhoto error', e);
    } finally { setBusy(false); }
  };

  // ---------- Analyze on backend ----------
  type Suggestion = {
    id: string; foodName: string; serving: string; confidence: number;
    macros: { caloriesKcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number };
  };
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mealType, setMealType] = useState<MealType>('Breakfast');
  const [edit, setEdit] = useState<Macro>({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const applyFromSuggestion = (s: Suggestion) => {
    setSelectedId(s.id);
    setEdit({
      calories: s.macros.caloriesKcal,
      protein:  s.macros.proteinG,
      carbs:    s.macros.carbsG,
      fat:      s.macros.fatG,
      fiber:    s.macros.fiberG,
    });
  };

  const runAnalyze = async (fileUri: string, _src: 'Camera' | 'Library') => {
    setMode('review'); openSheetTo(FULL_SHEET);
    setAnalyzeError(null); setSuggestions([]); setSelectedId(null);
    setEdit({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    try {
      setBusy(true);
      const res = await API.analyzePhoto({ uri: fileUri, mealType });
      setSuggestions(res.suggestions || []);
      if (res?.image?.absoluteUrl) setServerPhotoUrl(res.image.absoluteUrl);
      if (res.suggestions?.length) applyFromSuggestion(res.suggestions[0]);
    } catch (e: any) {
      setAnalyzeError('Could not analyze this image. You can still log it manually.');
      const fb = { id: 'fb', foodName: 'Meal', serving: '1 serving', confidence: 0.4,
        macros: { caloriesKcal: 400, proteinG: 20, carbsG: 45, fatG: 12, fiberG: 6 } };
      setSuggestions([fb]); applyFromSuggestion(fb);
    } finally { setBusy(false); }
  };

  // ---------- Review actions ----------
  const nudge = (k: keyof Macro, d: number) =>
    setEdit(e => ({ ...e, [k]: Math.max(0, Math.round((e[k] + d) * 10) / 10) }));

  const commitAdd = async () => {
    try {
      const res = await API.logMeal({
        date: todayISO(),
        type: mealType,
        title: suggestions.find(s => s.id === selectedId)?.foodName || 'Meal',
        imageAbsoluteUrl: serverPhotoUrl || undefined,
        macros: {
          caloriesKcal: Math.round(edit.calories),
          proteinG: Math.round(edit.protein),
          carbsG: Math.round(edit.carbs),
          fatG: Math.round(edit.fat),
          fiberG: Math.round(edit.fiber),
        },
      });

      // Update UI from server response
      await fetchToday();
    } catch (e) {
      console.warn('logMeal error', e);
    } finally {
      closeSheet();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.headerContent}>
          <View>
            <Text style={[styles.appName, { color: colors.text }]}>Calgooo</Text>
            <Text style={[styles.dateText, { color: colors.muted }]}>Today</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} />}
      >
        {/* Main Calorie Ring */}
        <View style={styles.mainRingSection}>
          <MacroRing
            label="Calories"
            current={totals.calories}
            goal={2200}
            color={colors.primary}
            size={200}
            strokeWidth={12}
            anim={ringAnim}
            textColor={colors.text}
            subTextColor={colors.muted}
            trackColor={colors.surfaceElev}
          />
          <View style={[styles.remainingBadge, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]}>
            <Text style={[styles.remainingText, { color: colors.muted }]}>{Math.max(0, 2200 - totals.calories)} left</Text>
          </View>
        </View>

        {/* Macros card */}
        <View style={[styles.macroCard, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]}>
          <View style={styles.macroHeader}>
            <Activity size={20} color={colors.text} />
            <Text style={[styles.macroTitle, { color: colors.text }]}>Macros</Text>
          </View>
          <View style={[styles.macroRings, { gap: 12, flexWrap: 'wrap' }]}>
            <MacroRing label="Protein" current={totals.protein} goal={110} color={colors.success} size={80} strokeWidth={6} anim={ringAnim} textColor={colors.text} subTextColor={colors.muted} trackColor={colors.surfaceElev} />
            <MacroRing label="Carbs"   current={totals.carbs}   goal={275} color={colors.primary} size={80} strokeWidth={6} anim={ringAnim} textColor={colors.text} subTextColor={colors.muted} trackColor={colors.surfaceElev} />
            <MacroRing label="Fat"     current={totals.fat}     goal={73}  color={colors.danger}  size={80} strokeWidth={6} anim={ringAnim} textColor={colors.text} subTextColor={colors.muted} trackColor={colors.surfaceElev} />
            <MacroRing label="Fiber"   current={totals.fiber}   goal={30}  color={colors.success} size={80} strokeWidth={6} anim={ringAnim} textColor={colors.text} subTextColor={colors.muted} trackColor={colors.surfaceElev} />
          </View>
        </View>

        {/* Meals for Today */}
        {loading ? (
          <View style={{ paddingVertical: 12 }} />
        ) : meals.length > 0 ? (
          <View style={styles.mealsSection}>
            <View style={styles.mealsHeader}>
              <Text style={[styles.mealsTitle, { color: colors.text }]}>Today’s Meals</Text>
              <TouchableOpacity style={[styles.addButton, { backgroundColor: colors.surfaceElev }]} onPress={openChooser}>
                <Plus size={16} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12 }}>
              {meals.map((m) => (
                <TouchableOpacity key={m.id} style={[styles.mealCard, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]} activeOpacity={0.95}>
                  <View style={styles.mealContent}>
                    <View style={styles.mealLeft}>
                      <View style={[styles.thumb, { borderColor: colors.border, backgroundColor: colors.surfaceElev }]}>
                        {m.imageAbsoluteUrl ? (
                          <Image source={{ uri: m.imageAbsoluteUrl }} style={{ width: '100%', height: '100%' }} />
                        ) : null}
                      </View>
                      <View style={styles.mealInfo}>
                        <Text style={[styles.mealName, { color: colors.text }]}>{m.type}</Text>
                        <Text style={[styles.mealTime, { color: colors.muted }]}>{m.title}</Text>
                      </View>
                    </View>
                    <View style={styles.mealRight}>
                      <Text style={[styles.mealCalories, { color: colors.text }]}>{m.macros.caloriesKcal}</Text>
                      <Text style={[styles.mealUnit, { color: colors.muted }]}>kcal</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <EmptyToday colors={colors} onPressScan={openChooser} />
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={[styles.floatingButton, { backgroundColor: colors.text, position: 'absolute', bottom: 24, right: 24 }]} onPress={openChooser} activeOpacity={0.9}>
        <CameraIcon size={28} color={colors.bg} />
      </TouchableOpacity>

      {/* Backdrop */}
      <Animated.View
        pointerEvents={sheetVisible ? 'auto' : 'none'}
        style={[RNStyleSheet.absoluteFillObject, { backgroundColor: '#000', opacity: backdrop.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) }]}
      >
        <Pressable style={{ flex: 1 }} onPress={closeSheet} />
      </Animated.View>

      {/* Bottom Sheet */}
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: WINDOW_H, transform: [{ translateY: transY }] }}>
        <View style={{ height: activeHeight, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', shadowColor: colors.text, shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 10 }}>

          {/* Handle */}
          <View style={{ alignItems: 'center', paddingVertical: 10 }}>
            <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
          </View>

          {/* Modes */}
          {mode === 'chooser' && (
            <View style={{ paddingHorizontal: 20, paddingBottom: 12 + insets.bottom, gap: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginBottom: 8 }}>Add from…</Text>
              <TouchableOpacity onPress={ensureCamera} activeOpacity={0.9} style={[styles.sourceRow, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                <View style={[styles.sourceIcon, { backgroundColor: colors.surfaceElev }]}><CameraIcon size={18} color={colors.text} /></View>
                <Text style={[styles.sourceText, { color: colors.text }]}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={pickFromLibrary} activeOpacity={0.9} style={[styles.sourceRow, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                <View style={[styles.sourceIcon, { backgroundColor: colors.surfaceElev }]}><ImageIcon size={18} color={colors.text} /></View>
                <Text style={[styles.sourceText, { color: colors.text }]}>Photo Library</Text>
              </TouchableOpacity>
              <Pressable onPress={closeSheet} style={{ alignSelf: 'center', paddingVertical: 10 }}>
                <Text style={{ color: colors.muted, textDecorationLine: 'underline', fontWeight: '600' }}>Cancel</Text>
              </Pressable>
            </View>
          )}

          {mode === 'camera' && (
            <View style={[styles.cameraContainer, { backgroundColor: '#000', marginHorizontal: 20, marginBottom: 12 }]}>
              <CameraView ref={camRef} facing="back" style={RNStyleSheet.absoluteFillObject} />
              <View style={[styles.camOverlayTop, { paddingTop: 8 }]}>
                <Pressable onPress={closeSheet} style={[styles.overlayPill, { backgroundColor: 'rgba(0,0,0,0.55)' }]}>
                  <Text style={styles.overlayPillText}>Cancel</Text>
                </Pressable>
              </View>
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.5)']} style={styles.bottomGradient} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
              <View style={[styles.camOverlayBottom, { paddingBottom: Math.max(insets.bottom, 16) }]}>
                <TouchableOpacity onPress={busy ? undefined : takePhoto} activeOpacity={0.9} style={[styles.shutter, busy && { opacity: 0.7 }]}>
                  <View style={styles.shutterOuter}>{busy ? <ActivityIndicator color="#000" /> : <View style={styles.shutterInner} />}</View>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === 'review' && (
            <>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 16 + insets.bottom + 88, gap: 16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>Review & Log</Text>
                <Text style={{ color: colors.muted }}>{analyzeError || 'Choose a match, tweak macros (incl. fiber), and select the meal.'}</Text>

                {(serverPhotoUrl || localPhoto?.uri) && (
                  <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                    <Image source={{ uri: serverPhotoUrl || localPhoto!.uri! }} style={{ width: '100%', height: 180 }} resizeMode="cover" />
                  </View>
                )}

                {/* Suggestions */}
                <View style={{ gap: 10 }}>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>AI Suggestions</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                    {suggestions.map((s) => {
                      const active = s.id === selectedId;
                      return (
                        <Pressable key={s.id} onPress={() => { setSelectedId(s.id); applyFromSuggestion(s); }}
                          style={[
                            { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, backgroundColor: colors.surface },
                            active ? { borderColor: colors.text, backgroundColor: colors.surfaceElev } : { borderColor: colors.border },
                          ]}>
                          <Text style={{ fontWeight: '600', color: colors.text }}>{s.foodName}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Meal type */}
                <View style={{ gap: 10 }}>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>Meal Type</Text>
                  <MealTypeChips value={mealType} onChange={setMealType} colors={colors} />
                </View>

                {/* Macros */}
                <View style={{ gap: 12 }}>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>Nutrition</Text>
                  <MacroEditor label="Calories" unit=""  k="calories" value={edit.calories} onNudge={nudge} colors={colors} />
                  <MacroEditor label="Protein"  unit="g" k="protein"  value={edit.protein}  onNudge={nudge} colors={colors} />
                  <MacroEditor label="Carbs"    unit="g" k="carbs"    value={edit.carbs}    onNudge={nudge} colors={colors} />
                  <MacroEditor label="Fat"      unit="g" k="fat"      value={edit.fat}      onNudge={nudge} colors={colors} />
                  <MacroEditor label="Fiber"    unit="g" k="fiber"    value={edit.fiber}    onNudge={nudge} colors={colors} />
                </View>
              </ScrollView>

              {/* Fixed footer */}
              <View style={[styles.reviewFooter, { backgroundColor: colors.surface, borderTopColor: colors.border, shadowColor: colors.text, paddingBottom: Math.max(insets.bottom, 12) }]}>
                <TouchableOpacity onPress={commitAdd} activeOpacity={0.9} style={[styles.primaryCta, { backgroundColor: colors.text }]}>
                  <Text style={[styles.primaryCtaText, { color: colors.bg }]}>Add to {mealType}</Text>
                </TouchableOpacity>
                <Pressable onPress={closeSheet} style={{ alignItems: 'center', paddingTop: 8 }}>
                  <Text style={{ color: colors.muted, textDecorationLine: 'underline', fontWeight: '600' }}>Cancel</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

/* ---------- Empty Today (fun teaching when no meals yet) ---------- */
function EmptyToday({ colors, onPressScan }: { colors: any; onPressScan: () => void }) {
  return (
    <View style={{ marginBottom: 24, gap: 12 }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>No meals today yet</Text>
      <View style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Scan your first meal ✨</Text>
        <Text style={{ color: colors.muted }}>
          Snap your plate or pick a photo. We’ll guess the food, fill macros (including fiber), and you can tweak before adding.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity onPress={onPressScan} activeOpacity={0.9} style={{ backgroundColor: colors.text, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 }}>
            <Text style={{ color: colors.bg, fontWeight: '800' }}>Open Scanner</Text>
          </TouchableOpacity>
          <Text style={{ color: colors.muted, alignSelf: 'center' }}>or tap + to add manually</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }}>Tip: Snacks are welcome. Many snacks. We don’t judge. 😄</Text>
      </View>
    </View>
  );
}

/* ---------- Macro Ring ---------- */
function MacroRing({ label, current, goal, color, size = 120, strokeWidth = 8, anim, textColor, subTextColor, trackColor }:{
  label: string; current: number; goal: number; color: string; size?: number; strokeWidth?: number; anim: Animated.Value; textColor: string; subTextColor: string; trackColor: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(current / Math.max(1, goal), 1);
  const animatedProgress = Animated.multiply(anim, progress);
  const dashOffset = Animated.multiply(Animated.subtract(1, animatedProgress), circumference);

  return (
    <View style={styles.ringContainer}>
      <View style={[styles.ringWrapper, { width: size, height: size }]}>
        <Svg width={size} height={size} style={styles.ringSvg}>
          <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
          <AnimatedCircle
            cx={size / 2} cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={dashOffset}
            rotation={-90}
            originX={size / 2}
            originY={size / 2}
          />
        </Svg>
        <View style={styles.ringCenter}>
          <Text style={[styles.ringValue, { color: textColor }]}>{Math.round(current)}</Text>
          <Text style={[styles.ringGoal, { color: subTextColor }]}>of {goal}</Text>
        </View>
      </View>
      <Text style={[styles.ringLabel, { color: subTextColor }]}>{label}</Text>
    </View>
  );
}

/* ---------- Chips & Editors ---------- */
function MealTypeChips({ value, onChange, colors }:{ value: MealType; onChange: (m: MealType) => void; colors: any }) {
  const opts: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {opts.map((opt) => {
        const active = value === opt;
        return (
          <Pressable key={opt} onPress={() => onChange(opt)}
            style={[
              { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1, backgroundColor: colors.surface },
              active ? { borderColor: colors.text, backgroundColor: colors.surfaceElev } : { borderColor: colors.border },
            ]}>
            <Text style={{ fontWeight: '600', color: colors.text }}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MacroEditor({ label, unit, k, value, onNudge, colors }:{
  label: string; unit: string; k: keyof Macro; value: number; onNudge: (k: keyof Macro, delta: number) => void; colors: any;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600', width: 90 }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TouchableOpacity onPress={() => onNudge(k, -5)} style={{ backgroundColor: colors.surfaceElev, borderColor: colors.border, borderWidth: 1.5, width: 36, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 18 }}>−</Text>
        </TouchableOpacity>
        <View style={{ minWidth: 80, alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.surfaceElev, borderColor: colors.border, borderWidth: 1.5 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{value}{unit}</Text>
        </View>
        <TouchableOpacity onPress={() => onNudge(k, +5)} style={{ backgroundColor: colors.surfaceElev, borderColor: colors.border, borderWidth: 1.5, width: 36, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 18 }}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 3 },
  headerContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 16 },
  appName: { fontSize: 24, fontWeight: 'bold' },
  dateText: { fontSize: 14, marginTop: 2 },

  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 100 },

  mainRingSection: { alignItems: 'center', paddingVertical: 32 },
  remainingBadge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginTop: 16, borderWidth: 1, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 4 },
  remainingText: { fontSize: 12, fontWeight: '600' },

  macroCard: { borderRadius: 24, padding: 24, marginBottom: 24, borderWidth: 1, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  macroHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  macroTitle: { fontSize: 18, fontWeight: 'bold', marginLeft: 8 },
  macroRings: { flexDirection: 'row', justifyContent: 'space-between' },

  ringContainer: { alignItems: 'center' },
  ringWrapper: { position: 'relative', alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute' },
  ringCenter: { alignItems: 'center', justifyContent: 'center' },
  ringValue: { fontSize: 20, fontWeight: 'bold' },
  ringGoal: { fontSize: 10, fontWeight: '600' },
  ringLabel: { fontSize: 14, fontWeight: '600', marginTop: 8 },

  mealsSection: { marginBottom: 24 },
  mealsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  mealsTitle: { fontSize: 18, fontWeight: 'bold' },

  mealCard: { borderRadius: 16, padding: 16, borderWidth: 1, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  mealContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mealLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  thumb: { width: 48, height: 48, borderRadius: 12, overflow: 'hidden', marginRight: 12, borderWidth: 1, backgroundColor: '#00000010' },
  mealInfo: { flex: 1 },
  mealName: { fontSize: 16, fontWeight: '600' },
  mealTime: { fontSize: 14 },
  mealRight: { alignItems: 'flex-end' },
  mealCalories: { fontSize: 18, fontWeight: 'bold' },
  mealUnit: { fontSize: 12 },

  floatingButton: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8 },

  // Chooser
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1 },
  sourceIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sourceText: { fontSize: 16, fontWeight: '700' },

  // Camera overlays
  cameraContainer: { flex: 1, borderRadius: 20, overflow: 'hidden' },
  camOverlayTop: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center' },
  overlayPill: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  overlayPillText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  bottomGradient: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 160 },
  camOverlayBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end' },
  shutter: { padding: 8, borderRadius: 999 },
  shutterOuter: { width: 74, height: 74, borderRadius: 37, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 10 },
  shutterInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#fff' },

  // Review footer
  reviewFooter: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 8 },
  primaryCta: { paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
  primaryCtaText: { fontWeight: '700', fontSize: 16 },
});
