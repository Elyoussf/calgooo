import BottomSheet from '@/components/BottomSheet';
import Button from '@/components/Button';
import Field from '@/components/Field';
import { useState } from 'react';
import { View } from 'react-native';

export default function CreateRecipe() {
  const [name, setName] = useState('My Recipe');
  return (
    <BottomSheet title="Create Recipe" initialSnap={0.6}>
      <View style={{ padding: 16, gap: 12 }}>
        <Field label="Name" value={name} onChangeText={setName} />
        <Button label="Save (mock)" onPress={() => { /* save fake */ }} />
      </View>
    </BottomSheet>
  );
}