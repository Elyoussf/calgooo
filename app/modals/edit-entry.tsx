import BottomSheet from '@/components/BottomSheet';
import Button from '@/components/Button';
import Field from '@/components/Field';
import { useMeals } from '@/hooks/useMeals';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

export default function EditEntry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getEntry, updateEntry } = useMeals();
  const router = useRouter();
  const entry = getEntry(id!);
  const [qty, setQty] = useState(String(entry?.servings ?? 1));

  return (
    <BottomSheet title="Edit Entry" initialSnap={0.5}>
      <View style={{ padding: 16, gap: 12 }}>
        <Field label="Servings" value={qty} onChangeText={setQty} keyboardType="numeric" />
        <Button label="Save" onPress={() => { updateEntry(entry!.id, { servings: Number(qty || 1) }); router.back(); }} />
      </View>
    </BottomSheet>
  );
}