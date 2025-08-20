import Card from '@/components/Card';
import TopBar from '@/components/TopBar';
import { useTheme } from '@/theme';
import { useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function Profile() {
  const { colors, spacing } = useTheme();

  // Profile state
  const [profile, setProfile] = useState({
    gender: 'Male',
    age: 28,
    height: 175, // cm
    weight: 70,  // kg
    timezone: 'Europe/London'
  });

  // Modal states
  const [editingField, setEditingField] = useState<null | 'gender' | 'age' | 'height' | 'weight' | 'timezone'>(null);
  const [tempValue, setTempValue] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');

  // Conversions
  const cmToFeet = (cm: number) => {
    const totalInches = cm / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${feet}'${inches}"`;
  };
  const kgToLbs = (kg: number) => Math.round(kg * 2.20462);

  // Edit helpers
  const openEditModal = (field: NonNullable<typeof editingField>, currentValue: string | number) => {
    setEditingField(field);
    setTempValue(String(currentValue));
  };

  const saveEdit = () => {
    if (!tempValue.trim() || !editingField) return;

    let value: string | number = tempValue;
    const isNumeric = editingField === 'age' || editingField === 'height' || editingField === 'weight';

    if (isNumeric) {
      const n = parseFloat(tempValue);
      if (isNaN(n) || n <= 0) return;
      value = n;
    }

    setProfile(prev => ({ ...prev, [editingField]: value } as any));
    setEditingField(null);
    setTempValue('');
  };

  const cancelEdit = () => {
    setEditingField(null);
    setTempValue('');
  };

  const genders = ['Male', 'Female', 'Other'] as const;
  const timezones = [
    'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome',
    'America/New_York', 'America/Los_Angeles', 'America/Chicago',
    'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Dubai'
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: spacing(2) }}>
      <TopBar title="Profile" subtitle="Your personal details" />

      {/* Personal Details ONLY */}
      <Card title="Personal Details">
        <View style={{ gap: spacing(2) }}>
          {/* Gender */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: spacing(1),
              borderBottomWidth: 1,
              borderBottomColor: colors.border || (colors.text + '20')
            }}
            onPress={() => openEditModal('gender', profile.gender)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ fontSize: 18 }}>👤</Text>
              <Text style={{ color: colors.text, fontSize: 16 }}>Gender</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ color: (colors as any).textSecondary || colors.text, fontSize: 16 }}>{profile.gender}</Text>
              <Text style={{ color: colors.primary, fontSize: 16 }}>✏️</Text>
            </View>
          </TouchableOpacity>

          {/* Age */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: spacing(1),
              borderBottomWidth: 1,
              borderBottomColor: colors.border || (colors.text + '20')
            }}
            onPress={() => openEditModal('age', profile.age)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ fontSize: 18 }}>🎂</Text>
              <Text style={{ color: colors.text, fontSize: 16 }}>Age</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ color: (colors as any).textSecondary || colors.text, fontSize: 16 }}>{profile.age} years</Text>
              <Text style={{ color: colors.primary, fontSize: 16 }}>✏️</Text>
            </View>
          </TouchableOpacity>

          {/* Height */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: spacing(1),
              borderBottomWidth: 1,
              borderBottomColor: colors.border || (colors.text + '20')
            }}
            onPress={() => openEditModal('height', profile.height)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ fontSize: 18 }}>📏</Text>
              <Text style={{ color: colors.text, fontSize: 16 }}>Height</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
                <Text style={{ color: (colors as any).textSecondary || colors.text, fontSize: 16 }}>
                  {heightUnit === 'cm' ? `${profile.height} cm` : cmToFeet(profile.height)}
                </Text>
                <Text style={{ color: colors.primary, fontSize: 16 }}>✏️</Text>
              </View>
              <TouchableOpacity onPress={() => setHeightUnit(heightUnit === 'cm' ? 'ft' : 'cm')}>
                <Text style={{ color: colors.primary, fontSize: 12, marginTop: 2 }}>
                  Switch to {heightUnit === 'cm' ? 'ft/in' : 'cm'}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Weight */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: spacing(1),
              borderBottomWidth: 1,
              borderBottomColor: colors.border || (colors.text + '20')
            }}
            onPress={() => openEditModal('weight', profile.weight)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ fontSize: 18 }}>⚖️</Text>
              <Text style={{ color: colors.text, fontSize: 16 }}>Weight</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
                <Text style={{ color: (colors as any).textSecondary || colors.text, fontSize: 16 }}>
                  {weightUnit === 'kg' ? `${profile.weight} kg` : `${kgToLbs(profile.weight)} lbs`}
                </Text>
                <Text style={{ color: colors.primary, fontSize: 16 }}>✏️</Text>
              </View>
              <TouchableOpacity onPress={() => setWeightUnit(weightUnit === 'kg' ? 'lbs' : 'kg')}>
                <Text style={{ color: colors.primary, fontSize: 12, marginTop: 2 }}>
                  Switch to {weightUnit === 'kg' ? 'lbs' : 'kg'}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Timezone */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingVertical: spacing(1)
            }}
            onPress={() => openEditModal('timezone', profile.timezone)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ fontSize: 18 }}>🌍</Text>
              <Text style={{ color: colors.text, fontSize: 16 }}>Timezone</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing(1) }}>
              <Text style={{ color: (colors as any).textSecondary || colors.text, fontSize: 16 }}>{profile.timezone}</Text>
              <Text style={{ color: colors.primary, fontSize: 16 }}>✏️</Text>
            </View>
          </TouchableOpacity>
        </View>
      </Card>

      {/* Edit Modal */}
      <Modal
        visible={!!editingField}
        transparent
        animationType="slide"
        onRequestClose={cancelEdit}
      >
        <View style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.5)',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <View style={{
            backgroundColor: (colors as any).cardBg || colors.bg,
            padding: spacing(3),
            borderRadius: 12,
            width: '85%',
            maxWidth: 350,
            margin: spacing(2)
          }}>
            <Text style={{
              color: colors.text,
              fontSize: 18,
              fontWeight: '600',
              marginBottom: spacing(2),
              textAlign: 'center'
            }}>
              Edit {editingField ? editingField.charAt(0).toUpperCase() + editingField.slice(1) : ''}
            </Text>

            {editingField === 'gender' ? (
              <View style={{ gap: spacing(1) }}>
                {genders.map((gender) => (
                  <TouchableOpacity
                    key={gender}
                    style={{
                      padding: spacing(2),
                      backgroundColor: tempValue === gender ? colors.primary + '20' : 'transparent',
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: tempValue === gender ? colors.primary : (colors.border || colors.text + '20')
                    }}
                    onPress={() => setTempValue(gender)}
                  >
                    <Text style={{ color: colors.text, textAlign: 'center' }}>{gender}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : editingField === 'timezone' ? (
              <ScrollView style={{ maxHeight: 250 }}>
                <View style={{ gap: spacing(1) }}>
                  {timezones.map((tz) => (
                    <TouchableOpacity
                      key={tz}
                      style={{
                        padding: spacing(2),
                        backgroundColor: tempValue === tz ? colors.primary + '20' : 'transparent',
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: tempValue === tz ? colors.primary : (colors.border || colors.text + '20')
                      }}
                      onPress={() => setTempValue(tz)}
                    >
                      <Text style={{ color: colors.text, textAlign: 'center' }}>{tz}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            ) : (
              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: colors.border || colors.text + '40',
                  borderRadius: 8,
                  padding: spacing(2),
                  color: colors.text,
                  backgroundColor: (colors as any).inputBg || colors.bg,
                  fontSize: 16
                }}
                value={tempValue}
                onChangeText={setTempValue}
                placeholder={`Enter ${editingField || ''}`}
                placeholderTextColor={(colors as any).textSecondary || colors.text + '60'}
                keyboardType={(editingField === 'age' || editingField === 'height' || editingField === 'weight') ? 'numeric' : 'default'}
                autoFocus
              />
            )}

            <View style={{
              flexDirection: 'row',
              gap: spacing(2),
              marginTop: spacing(3),
              justifyContent: 'space-between'
            }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  padding: spacing(2),
                  borderRadius: 8,
                  backgroundColor: (colors as any).textSecondary || colors.text + '20',
                  alignItems: 'center'
                }}
                onPress={cancelEdit}
              >
                <Text style={{ color: colors.text, fontWeight: '500' }}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flex: 1,
                  padding: spacing(2),
                  borderRadius: 8,
                  backgroundColor: colors.primary,
                  alignItems: 'center'
                }}
                onPress={saveEdit}
              >
                <Text style={{ color: 'white', fontWeight: '500' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
