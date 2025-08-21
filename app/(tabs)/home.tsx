// app/(tabs)/home.tsx
import { useTheme } from '@/theme';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Activity, Camera as CameraIcon, Image as ImageIcon, Plus, Sparkles, Utensils } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  LayoutChangeEvent,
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
import Svg, { Circle, Defs, Mask, Path, Rect } from 'react-native-svg';
import { API } from '../../src/lib/api';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type Macro = { calories: number; protein: number; carbs: number; fat: number; fiber: number };
type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
type Mode = 'chooser' | 'camera' | 'review';

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function Home() {
  const insets = useSafeAreaInsets();
  const tabH = useBottomTabBarHeight?.() ?? 0;
  const SAFE_BOTTOM = Math.max(insets.bottom, 12) + tabH;

  const { height: WINDOW_H, width: WINDOW_W } = useWindowDimensions();
  const { colors } = useTheme();

  // ---------- Sheet sizing ----------
  const FULL_SHEET = useMemo(
    () => Math.round(Math.min(WINDOW_H * 0.92, WINDOW_H - (56 + insets.bottom + 12))),
    [WINDOW_H, insets.bottom]
  );
  const CHOOSER_SHEET = Math.round(220 + SAFE_BOTTOM);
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

  // ---------- Today data ----------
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
    } catch {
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
    } catch {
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
      await API.logMeal({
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
      await fetchToday();
    } finally {
      closeSheet();
    }
  };

  const isEmpty = !loading && meals.length === 0;

  // ---------- FAB exact coordinates (for spotlight) ----------
  const [fabRect, setFabRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const onFabLayout = (e: LayoutChangeEvent) => setFabRect(e.nativeEvent.layout);

  // ---------- Cloudy loading pulse ----------
  const cloudy = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    if (!loading) return;
    cloudy.setValue(0.6);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudy, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(cloudy, { toValue: 0.6, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [loading]);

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
        {/* Cloudy skeleton for header widgets */}
        {loading ? (
          <Animated.View style={{ opacity: cloudy }}>
            <View style={{ alignItems: 'center', paddingVertical: 32 }}>
              <View style={{ width: 200, height: 200, borderRadius: 100, backgroundColor: colors.surfaceElev }} />
              <View style={{ alignSelf: 'center', marginTop: 16, width: 120, height: 28, borderRadius: 14, backgroundColor: colors.surfaceElev }} />
            </View>
            <View style={[styles.macroCard, { backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.text }]}>
              <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <View key={i} style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: colors.surfaceElev }} />
                ))}
              </View>
            </View>
          </Animated.View>
        ) : (
          <>
            {!isEmpty && (
              <>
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
              </>
            )}

            {/* Meals for Today */}
            {meals.length > 0 ? (
              <View style={styles.mealsSection}>
                <View style={styles.mealsHeader}>
                  <Text style={[styles.mealsTitle, { color: colors.text }]}>Today's Meals</Text>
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
              !loading && <EmptyToday colors={colors} />
            )}
          </>
        )}
      </ScrollView>

      {/* FAB wrapper (we measure THIS for exact spotlight alignment) */}
      <View
        onLayout={onFabLayout}
        style={{ position: 'absolute', bottom: 24 + tabH, right: 24, width: 64, height: 64 }}
        pointerEvents="box-none"
      >
        <TouchableOpacity style={[styles.floatingButton, { backgroundColor: colors.text }]} onPress={openChooser} activeOpacity={0.9}>
          <CameraIcon size={28} color={colors.bg} />
        </TouchableOpacity>
      </View>

      {/* Spotlight overlay (stronger shadow; spiral arrow) */}
      {isEmpty && fabRect && (
        <SpotlightOverlay
          colors={colors}
          windowWidth={WINDOW_W}
          windowHeight={WINDOW_H}
          fabRect={fabRect}
        />
      )}

      {/* Backdrop (for sheet only) */}
      <Animated.View
        pointerEvents={sheetVisible ? 'auto' : 'none'}
        style={[
          RNStyleSheet.absoluteFillObject,
          { backgroundColor: '#000', opacity: backdrop.interpolate({ inputRange: [0, 1], outputRange: [0, 0.65] }) }
        ]}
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
            <View style={{ paddingHorizontal: 20, paddingBottom: SAFE_BOTTOM, gap: 12 }}>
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
              <LinearGradient colors={['transparent', 'rgba(146, 135, 135, 0.5)']} style={styles.bottomGradient} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
              <View style={[styles.camOverlayBottom, { paddingBottom: SAFE_BOTTOM }]}>
                <TouchableOpacity onPress={busy ? undefined : takePhoto} activeOpacity={0.9} style={[styles.shutter, busy && { opacity: 0.7 }]}>
                  <View style={styles.shutterOuter}>{busy ? <ActivityIndicator color="#000" /> : <View style={styles.shutterInner} />}</View>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {mode === 'review' && (
            <>
              {/* extra paddingBottom so "Add to…" never overlaps last row */}
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 20, paddingBottom: SAFE_BOTTOM + 120, gap: 16 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>Review & Log</Text>
                <Text style={{ color: colors.muted }}>
                  {analyzeError || 'Choose a match, tweak macros (incl. fiber), and select the meal.'}
                </Text>

                {(serverPhotoUrl || localPhoto?.uri) && (
                  <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                    <Image source={{ uri: serverPhotoUrl || localPhoto!.uri! }} style={{ width: '100%', height: 180 }} resizeMode="cover" />
                  </View>
                )}

                {/* Suggestions */}
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[styles.sectionLabel, { color: colors.text }]}>AI Suggestions</Text>
                    {busy && <ActivityIndicator size="small" color={colors.muted} />}
                  </View>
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
                    {!suggestions.length && !busy && (
                      <Text style={{ color: colors.muted }}>No suggestions — enter manually below.</Text>
                    )}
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
              <View style={[styles.reviewFooter, { backgroundColor: colors.surface, borderTopColor: colors.border, shadowColor: colors.text, paddingBottom: SAFE_BOTTOM }]}>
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

/* ---------- Spotlight Overlay with spiral arrow ---------- */
function SpotlightOverlay({
  colors,
  windowWidth,
  windowHeight,
  fabRect,
}: {
  colors: any;
  windowWidth: number;
  windowHeight: number;
  fabRect: { x: number; y: number; width: number; height: number };
}) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1.0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const cx = fabRect.x + fabRect.width / 2;
  const cy = fabRect.y + fabRect.height / 2;
  const holeR = Math.max(fabRect.width, fabRect.height) * 0.9;
  const RING_INSET = 8;     // you drew the ring at holeR + 8
const RING_STROKE = 3;    // the ring borderWidth
const TIP_RADIUS  = holeR + RING_INSET + RING_STROKE * 0.5; // sit on ring edge
  return (
    <Animated.View pointerEvents="none" style={[RNStyleSheet.absoluteFillObject, { opacity: fadeAnim }]}>
      {/* Darker dim with mask */}
      <Svg width={windowWidth} height={windowHeight} style={RNStyleSheet.absoluteFillObject}>
        <Defs>
          <Mask id="mask" x="0" y="0" width={windowWidth} height={windowHeight}>
            <Rect x="0" y="0" width={windowWidth} height={windowHeight} fill="#fff" />
            <Circle cx={cx} cy={cy} r={holeR} fill="#000" />
          </Mask>
        </Defs>
        <Rect x="0" y="0" width={windowWidth} height={windowHeight}
      fill="#000" fillOpacity={0.96} mask="url(#mask)" />
      </Svg>

      <Animated.View
        style={{
          position: 'absolute',
          left: cx - (holeR + 8),
          top: cy - (holeR + 8),
          width: (holeR + 8) * 2,
          height: (holeR + 8) * 2,
          borderRadius: holeR + 8,
          borderWidth: 3,
          borderColor: '#FFFFFF',
          transform: [{ scale: pulseAnim }],
          shadowColor: '#FFFFFF',
          shadowOpacity: 0.5,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 0 },
          elevation: 8,
          backgroundColor: 'transparent',
        }}
      />

  <CurvedCalloutArrow
  fab={{ x: cx, y: cy }}
  textTop={Math.max(24, cy - (holeR + 128))}
  color="#fff"
  windowWidth={windowWidth}
  windowHeight={windowHeight}
  endRadius={TIP_RADIUS +13}
/>


      {/* Callout text */}
      <Animated.View
        style={[
          styles.spotlightTextContainer,
          { position: 'absolute', left: 24, right: 24, top: Math.max(24, cy - (holeR + 128)), transform: [{ scale: pulseAnim }] }
        ]}
      >
        <Text
          style={[
            styles.spotlightText,
            {
              color: '#fff',
              textShadowColor: 'rgba(0,0,0,0.9)',
              textShadowOffset: { width: 0, height: 2 },
              textShadowRadius: 6,
            },
          ]}
        >
          Tap here to scan your first meal! 📸
        </Text>
      </Animated.View>
    </Animated.View>
  );
}



function CurvedCalloutArrow({
  fab,
  textTop,
  color = '#fff',
  windowWidth,
  windowHeight,
  endRadius,                  // <<< radius from center where the tip should land
}: {
  fab: { x: number; y: number };
  textTop: number;
  color?: string;
  windowWidth: number;
  windowHeight: number;
  endRadius: number;
}) {
  // Start a bit left of the FAB, just under the callout text
  const startX = Math.max(24, fab.x - 160);
  const startY = textTop + 52;

  // Angle from the text toward the FAB center
  const theta = Math.atan2(fab.y - startY, fab.x - startX);

  // Tip sits on the ring circumference (edge of the “hole” + stroke)
const endX = fab.x - endRadius * Math.cos(theta);
const endY = fab.y - endRadius * Math.sin(theta);

  // Gentle S-curve control points
  const cp1x = startX + (endX - startX) * 0.25;
  const cp1y = startY + 70;
  const cp2x = startX + (endX - startX) * 0.78;
  const cp2y = endY - 90;

  const d = `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`;

  // Animate dash + slight breathing
  const dashAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0.9)).current;
  useEffect(() => {
    const dashLoop = Animated.loop(
      Animated.timing(dashAnim, { toValue: 160, duration: 2400, useNativeDriver: false, easing: Easing.linear })
    );
    const opLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacityAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 0.75, duration: 900, useNativeDriver: true }),
      ])
    );
    dashLoop.start(); opLoop.start();
    return () => { dashLoop.stop(); opLoop.stop(); };
  }, []);

  const dashOffset = dashAnim.interpolate({ inputRange: [0, 160], outputRange: [0, 80] });

  // Arrowhead points INWARD to the center
  const ux = (fab.x - endX);
  const uy = (fab.y - endY);
  const uLen = Math.max(1, Math.hypot(ux, uy));
  const vx = ux / uLen, vy = uy / uLen;
  const headLen = 18, headWidth = 10;

  const baseX = endX + vx * headLen;
  const baseY = endY + vy * headLen;
  const px = -vy, py = vx; // perpendicular
  const leftX = baseX + px * headWidth;
  const leftY = baseY + py * headWidth;
  const rightX = baseX - px * headWidth;
  const rightY = baseY - py * headWidth;

  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, opacity: opacityAnim }}>
      <Svg width={windowWidth} height={windowHeight} style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* glow */}
        <AnimatedPath
          d={d}
          stroke={color}
          strokeWidth={6}
          strokeDasharray="10 6"
          strokeDashoffset={(dashOffset as unknown) as number}
          strokeLinecap="round"
          opacity={0.28}
          fill="none"
        />
        {/* main line */}
        <AnimatedPath
          d={d}
          stroke={color}
          strokeWidth={3}
          strokeDasharray="10 6"
          strokeDashoffset={(dashOffset as unknown) as number}
          strokeLinecap="round"
          fill="none"
        />
        {/* head on the ring edge */}
        <Path d={`M ${leftX} ${leftY} L ${endX} ${endY} L ${rightX} ${rightY} Z`} fill={color} stroke={color} strokeWidth={2} />
      </Svg>
    </Animated.View>
  );
}

/* ---------- Empty State ---------- */
function EmptyToday({ colors }: { colors: any }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const sparkleRotate = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 100, friction: 8, useNativeDriver: true }),
      Animated.timing(slideUpAnim, { toValue: 0, duration: 600, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();

    const sparkleAnimation = Animated.loop(Animated.timing(sparkleRotate, { toValue: 1, duration: 3000, easing: Easing.linear, useNativeDriver: true }));
    sparkleAnimation.start();
    return () => sparkleAnimation.stop();
  }, []);

  const sparkleRotation = sparkleRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <Animated.View style={[styles.emptyContainer, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
      <View style={[styles.emptyHero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.backgroundElements}>
          <Animated.View style={[styles.sparkleIcon, { transform: [{ rotate: sparkleRotation }], top: 20, right: 30 }]}>
            <Sparkles size={24} color={colors.primary} opacity={0.6} />
          </Animated.View>
          <Animated.View style={[styles.sparkleIcon, { transform: [{ rotate: sparkleRotation }], bottom: 40, left: 40 }]}>
            <Sparkles size={18} color={colors.success} opacity={0.4} />
          </Animated.View>
        </View>

        <View style={[styles.illustrationContainer, { backgroundColor: colors.surfaceElev }]}>
          <LinearGradient
            colors={[colors.primary + '20', colors.success + '20']}
            style={styles.illustrationGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.illustrationContent}>
              <Utensils size={48} color={colors.primary} />
              <View style={[styles.plusOverlay, { backgroundColor: colors.success }]}>
                <CameraIcon size={20} color={colors.surface} />
              </View>
            </View>
          </LinearGradient>
        </View>

        <Animated.View style={[styles.emptyContent, { transform: [{ translateY: slideUpAnim }] }]}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Hey there, foodie! 🍽️</Text>
          <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
            Ready to track your nutrition? Just snap a pic and let our AI do the magic!
          </Text>

          <View style={styles.featureList}>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>🤖</Text>
              <Text style={[styles.featureText, { color: colors.muted }]}>Smart food detection</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>⚡</Text>
              <Text style={[styles.featureText, { color: colors.muted }]}>Instant macro breakdown</Text>
            </View>
            <View style={styles.featureItem}>
              <Text style={styles.featureEmoji}>🎯</Text>
              <Text style={[styles.featureText, { color: colors.muted }]}>Complete nutrition tracking</Text>
            </View>
          </View>
        </Animated.View>
      </View>

      <Animated.View style={[styles.tipContainer, { backgroundColor: colors.surfaceElev, borderColor: colors.border, opacity: fadeAnim }]}>
        <Text style={styles.tipEmoji}>💡</Text>
        <Text style={[styles.tipText, { color: colors.muted }]}>
          <Text style={{ fontWeight: '600', color: colors.text }}>Pro tip:</Text> Better lighting = better recognition!
        </Text>
      </Animated.View>
    </Animated.View>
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
            strokeDashoffset={dashOffset as any}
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
  addButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },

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

  spotlightTextContainer: {
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    elevation: 8,
  },
  spotlightText: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Empty State
  emptyContainer: { marginBottom: 32, gap: 16, paddingTop: 40 },
  emptyHero: {
    borderRadius: 24,
    padding: 32,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    position: 'relative',
    overflow: 'hidden',
  },
  backgroundElements: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sparkleIcon: { position: 'absolute' },
  illustrationContainer: { width: 120, height: 120, borderRadius: 60, alignSelf: 'center', marginBottom: 24, overflow: 'hidden' },
  illustrationGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  illustrationContent: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  plusOverlay: {
    position: 'absolute', bottom: -8, right: -8, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.7, shadowRadius: 4, elevation: 4,
  },
  emptyContent: { alignItems: 'center', gap: 16, marginBottom: 24 },
  emptyTitle: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  emptySubtitle: { fontSize: 16, textAlign: 'center', lineHeight: 22, marginBottom: 8 },
  featureList: { gap: 12, alignItems: 'flex-start' },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureEmoji: { fontSize: 18 },
  featureText: { fontSize: 14, fontWeight: '500' },
  tipContainer: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  tipEmoji: { fontSize: 16 },
  tipText: { fontSize: 13, flex: 1, lineHeight: 18 },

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
  sectionLabel: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
});
