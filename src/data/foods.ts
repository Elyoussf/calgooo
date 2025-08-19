export type Food = { id: string; name: string; brand: string; calories: number; protein: number; carbs: number; fat: number; serving: string };

const foods: Food[] = [
  { id: 'f1', name: 'Greek Yogurt 0%', brand: 'Fage', calories: 80, protein: 15, carbs: 6, fat: 0, serving: '170g' },
  { id: 'f2', name: 'Chicken Breast', brand: 'Kirkland', calories: 165, protein: 31, carbs: 0, fat: 3, serving: '100g' },
  { id: 'f3', name: 'Oats', brand: 'Quaker', calories: 150, protein: 5, carbs: 27, fat: 3, serving: '40g' },
  { id: 'f4', name: 'Banana', brand: 'Dole', calories: 105, protein: 1, carbs: 27, fat: 0, serving: '118g' },
  { id: 'f5', name: 'Almond Butter', brand: 'Barney', calories: 190, protein: 7, carbs: 7, fat: 16, serving: '32g' },
  { id: 'f6', name: 'Protein Shake', brand: 'ISO 100', calories: 120, protein: 25, carbs: 3, fat: 1, serving: '1 scoop' },
  { id: 'f7', name: 'Eggs', brand: 'Generic', calories: 70, protein: 6, carbs: 1, fat: 5, serving: '1 large' },
  { id: 'f8', name: 'Rice (cooked)', brand: 'Generic', calories: 206, protein: 4, carbs: 45, fat: 0, serving: '1 cup' },
  { id: 'f9', name: 'Olive Oil', brand: 'Extra Virgin', calories: 119, protein: 0, carbs: 0, fat: 14, serving: '1 cup'}]

  export default foods