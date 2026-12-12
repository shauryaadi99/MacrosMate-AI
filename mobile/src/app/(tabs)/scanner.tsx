import React, { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Camera,
  ImagePlus,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import { compressMobileImage } from '@/lib/imageUtils';
import type { FoodItem, MealType } from '@/lib/types';

interface AnalysisResponse {
  mealTitle: string;
  suggestedMealType: MealType;
  items: FoodItem[];
  needsClarification: boolean;
  clarificationQuestions: string[];
  disclaimer: string;
  aiMeta: {
    providerUsed: 'gemini' | 'groq';
    fallbackUsed: boolean;
    fallbackReason?: string | null;
  };
}

const QUICK_EXAMPLES = [
  '2 rotis, 1 bowl dal, paneer sabzi & rice',
  '1 masala dosa with sambar and chutney',
  '1 bowl poha with peanuts & masala chai',
];

export default function ScannerScreen() {
  const router = useRouter();
  const { notifyDataChanged } = useAuth();
  const { colors } = useTheme();

  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);

  const [mealTitle, setMealTitle] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [clarificationText, setClarificationText] = useState('');

  const totals = useMemo(() => {
    const sum = items.reduce(
      (acc, i) => {
        acc.calories += Number(i.calories) || 0;
        acc.protein += Number(i.protein) || 0;
        acc.carbs += Number(i.carbs) || 0;
        acc.fat += Number(i.fat) || 0;
        acc.fibre += Number(i.fibre) || 0;
        acc.sugar += Number(i.sugar) || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0 }
    );
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      calories: Math.round(sum.calories),
      protein: r1(sum.protein),
      carbs: r1(sum.carbs),
      fat: r1(sum.fat),
      fibre: r1(sum.fibre),
      sugar: r1(sum.sugar),
    };
  }, [items]);

  const handleCaptureCamera = async () => {
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Permission', 'Allow camera access in Settings to scan food.');
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });

    if (!res.canceled && res.assets[0]) {
      const compressed = await compressMobileImage(res.assets[0].uri);
      setImageUri(compressed.uri);
      setImageBase64(compressed.base64);
    }
  };

  const handlePickGallery = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photo Permission', 'Allow photo library access to upload a meal image.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });

    if (!res.canceled && res.assets[0]) {
      const compressed = await compressMobileImage(res.assets[0].uri);
      setImageUri(compressed.uri);
      setImageBase64(compressed.base64);
    }
  };

  const runAnalysis = async (clarification = '') => {
    if (!description.trim() && !imageBase64) {
      setError('Capture a food photo, pick from gallery, or describe your meal.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    try {
      const res = await apiRequest<AnalysisResponse>('/ai/analyze-food', {
        method: 'POST',
        body: {
          description: description.trim(),
          imageBase64: imageBase64 || '',
          imageMimeType: 'image/jpeg',
          clarification: clarification.trim(),
        },
      });
      setAnalysis(res);
      setMealTitle(res.mealTitle);
      setMealType(res.suggestedMealType);
      setItems(res.items);
      setClarificationText('');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'AI analysis failed. Your photo and notes are preserved—please retry.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const updateItem = (idx: number, field: keyof FoodItem, val: string) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'name' || field === 'unit') {
          return { ...item, [field]: val };
        }
        const num = Math.max(0, Number(val) || 0);
        if (field === 'quantity' && item.quantity > 0 && num > 0) {
          const factor = num / item.quantity;
          const r1 = (n: number) => Math.round(n * factor * 10) / 10;
          return {
            ...item,
            quantity: num,
            calories: Math.round(item.calories * factor),
            protein: r1(item.protein),
            carbs: r1(item.carbs),
            fat: r1(item.fat),
            fibre: r1(item.fibre || 0),
            sugar: r1(item.sugar || 0),
          };
        }
        return { ...item, [field]: num };
      })
    );
  };

  const handleSaveConfirmed = async () => {
    if (items.length === 0) {
      setError('Add at least one food item before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/meals', {
        method: 'POST',
        body: {
          mealType,
          title: mealTitle.trim() || 'Scanned Meal',
          foodItems: items,
          aiProviderUsed: analysis?.aiMeta.providerUsed || 'manual',
          imageBase64: imageBase64 || undefined,
          imageMimeType: 'image/jpeg',
        },
      });
      notifyDataChanged();
      setDescription('');
      setImageUri(null);
      setImageBase64(null);
      setAnalysis(null);
      setItems([]);
      router.replace('/(tabs)');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save meal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell
      title="AI Food Scanner"
      subtitle="Snap your meal, add optional notes, and confirm portions before saving."
    >
      {error ? (
        <View
          style={[
            styles.errBox,
            { backgroundColor: colors.dangerBg, borderColor: colors.danger },
          ]}
        >
          <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          <View style={styles.row2}>
            <Pressable
              onPress={() => router.push('/(tabs)/settings')}
              style={[styles.smallOutlineBtn, { borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                AI Settings
              </Text>
            </Pressable>
            <Pressable
              onPress={() => runAnalysis()}
              style={[styles.smallOutlineBtn, { borderColor: colors.primary }]}
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                Retry
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Capture / Upload Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>1. Meal Input</Text>

        {imageUri ? (
          <View style={styles.previewWrap}>
            <Image source={{ uri: imageUri }} style={styles.previewImg} />
            <Pressable
              onPress={() => {
                setImageUri(null);
                setImageBase64(null);
              }}
              style={[styles.removeImgBtn, { backgroundColor: colors.danger }]}
            >
              <X size={16} color="#fff" />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.row2}>
          <Pressable
            onPress={handleCaptureCamera}
            style={[
              styles.captureBtn,
              { backgroundColor: colors.cardMuted, borderColor: colors.border },
            ]}
          >
            <Camera size={18} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
              Take Photo
            </Text>
          </Pressable>
          <Pressable
            onPress={handlePickGallery}
            style={[
              styles.captureBtn,
              { backgroundColor: colors.cardMuted, borderColor: colors.border },
            ]}
          >
            <ImagePlus size={18} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
              Gallery
            </Text>
          </Pressable>
        </View>

        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          placeholder="Describe your meal (e.g., 2 rotis, 1 bowl dal, paneer sabzi)"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.textArea,
            {
              color: colors.text,
              borderColor: colors.border,
              backgroundColor: colors.cardMuted,
            },
          ]}
        />

        <View style={styles.chipsWrap}>
          {QUICK_EXAMPLES.map((ex) => (
            <Pressable
              key={ex}
              onPress={() => setDescription(ex)}
              style={[
                styles.exChip,
                { backgroundColor: colors.cardMuted, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>{ex}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => runAnalysis()}
          disabled={analyzing || (!description.trim() && !imageBase64)}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: colors.primary,
              opacity: analyzing || (!description.trim() && !imageBase64) ? 0.6 : 1,
            },
          ]}
        >
          {analyzing ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <>
              <Sparkles size={16} color={colors.primaryText} />
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Analyze Meal
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Confirmation Screen */}
      {items.length > 0 || analysis ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.primary },
          ]}
        >
          <View style={styles.confirmHeader}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              2. Review & Confirm
            </Text>
            {analysis?.aiMeta ? (
              <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800' }}>
                {analysis.aiMeta.providerUsed.toUpperCase()}
                {analysis.aiMeta.fallbackUsed ? ' (FALLBACK)' : ''}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.noticeBox,
              { backgroundColor: colors.cardMuted, borderColor: colors.amber },
            ]}
          >
            <Text style={{ color: colors.amber, fontSize: 12 }}>
              {analysis?.disclaimer ||
                'Image-based nutrition values are approximate. Adjust portions before saving.'}
            </Text>
          </View>

          {analysis?.needsClarification && analysis.clarificationQuestions.length > 0 ? (
            <View
              style={[
                styles.noticeBox,
                { backgroundColor: colors.accentBg, borderColor: colors.primary },
              ]}
            >
              <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '700' }}>
                Clarification needed:
              </Text>
              {analysis.clarificationQuestions.map((q) => (
                <Text key={q} style={{ color: colors.text, fontSize: 12, marginTop: 2 }}>
                  • {q}
                </Text>
              ))}
              <View style={[styles.row2, { marginTop: 8 }]}>
                <TextInput
                  value={clarificationText}
                  onChangeText={setClarificationText}
                  placeholder="e.g. medium bowls, 1 tsp ghee"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.smallInput,
                    {
                      flex: 1,
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => runAnalysis(clarificationText)}
                  disabled={!clarificationText.trim() || analyzing}
                  style={[styles.refineBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '700' }}>
                    Refine
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <TextInput
            value={mealTitle}
            onChangeText={setMealTitle}
            placeholder="Meal Title"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.smallInput,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />

          <ChoiceChips
            value={mealType}
            onChange={setMealType}
            options={[
              { value: 'breakfast', label: 'Breakfast' },
              { value: 'lunch', label: 'Lunch' },
              { value: 'evening_snacks', label: 'Snacks' },
              { value: 'dinner', label: 'Dinner' },
              { value: 'custom', label: 'Custom' },
            ]}
          />

          {/* Totals Bar */}
          <View style={[styles.totalsBar, { backgroundColor: colors.cardMuted }]}>
            {[
              { label: 'kcal', val: `${totals.calories}` },
              { label: 'Prot', val: `${totals.protein}g` },
              { label: 'Carb', val: `${totals.carbs}g` },
              { label: 'Fat', val: `${totals.fat}g` },
            ].map((t) => (
              <View key={t.label} style={{ alignItems: 'center' }}>
                <Text style={{ color: colors.textMuted, fontSize: 10 }}>{t.label}</Text>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                  {t.val}
                </Text>
              </View>
            ))}
          </View>

          {items.map((item, idx) => (
            <View
              key={`${idx}-${item.name}`}
              style={[
                styles.itemCard,
                { backgroundColor: colors.cardMuted, borderColor: colors.border },
              ]}
            >
              <View style={styles.row2}>
                <TextInput
                  value={item.name}
                  onChangeText={(v) => updateItem(idx, 'name', v)}
                  style={[
                    styles.smallInput,
                    {
                      flex: 1,
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                      fontWeight: '700',
                    },
                  ]}
                />
                <Pressable
                  onPress={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  style={styles.trashBtn}
                >
                  <Trash2 size={16} color={colors.danger} />
                </Pressable>
              </View>

              <View style={styles.itemGrid}>
                {(
                  [
                    ['quantity', 'Qty'],
                    ['unit', 'Unit'],
                    ['calories', 'kcal'],
                    ['protein', 'Prot'],
                    ['carbs', 'Carb'],
                    ['fat', 'Fat'],
                  ] as const
                ).map(([field, label]) => (
                  <View key={field} style={styles.gridCell}>
                    <Text style={{ color: colors.textMuted, fontSize: 10 }}>{label}</Text>
                    <TextInput
                      value={String(item[field] ?? '')}
                      onChangeText={(v) => updateItem(idx, field, v)}
                      keyboardType={field === 'unit' ? 'default' : 'decimal-pad'}
                      style={[
                        styles.tinyInput,
                        {
                          color: colors.text,
                          borderColor: colors.border,
                          backgroundColor: colors.card,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}

          <Pressable
            onPress={() =>
              setItems((prev) => [
                ...prev,
                {
                  name: 'Custom Item',
                  quantity: 1,
                  unit: 'serving',
                  calories: 100,
                  protein: 4,
                  carbs: 15,
                  fat: 2,
                },
              ])
            }
            style={[styles.smallOutlineBtn, { borderColor: colors.border, alignSelf: 'flex-start' }]}
          >
            <Plus size={14} color={colors.text} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
              Add Item
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSaveConfirmed}
            disabled={saving}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            {saving ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <>
                <Save size={16} color={colors.primaryText} />
                <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                  Confirm & Save ({totals.calories} kcal)
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  errBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  previewWrap: { position: 'relative', borderRadius: 16, overflow: 'hidden' },
  previewImg: { width: '100%', height: 210, resizeMode: 'cover' },
  removeImgBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row2: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  captureBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 13,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    minHeight: 84,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  exChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  primaryBtn: {
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800' },
  confirmHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noticeBox: { borderWidth: 1, borderRadius: 12, padding: 10 },
  smallInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 40, fontSize: 13 },
  refineBtn: { borderRadius: 10, paddingHorizontal: 14, height: 40, justifyContent: 'center' },
  totalsBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderRadius: 14,
    paddingVertical: 10,
  },
  itemCard: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 8 },
  trashBtn: { padding: 6 },
  itemGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gridCell: { width: '31.5%', gap: 2 },
  tinyInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, height: 34, fontSize: 12 },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
