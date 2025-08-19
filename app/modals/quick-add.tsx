import BottomSheet from '@/components/BottomSheet';
import Button from '@/components/Button';
import Field from '@/components/Field';
import { useMeals } from '@/hooks/useMeals';
import { useState } from 'react';
import { View } from 'react-native';

export default function QuickAdd() {
  const [cal, setCal] = useState('100');
  const { quickAdd } = useMeals();
  return (
    <BottomSheet title="Quick Add Calories" initialSnap={0.5}>
      <View style={{ padding: 16, gap: 12 }}>
        <Field label="Calories" value={cal} onChangeText={setCal} keyboardType="numeric" />
        <Button label="Add" onPress={() => quickAdd(Number(cal || 0))} />
      </View>
    </BottomSheet>
  );
}