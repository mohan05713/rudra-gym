export type BmiCategory = 'Underweight' | 'Normal weight' | 'Overweight' | 'Obese';

export function calculateBmi(heightCm: number, weightKg: number): { bmi: number; category: BmiCategory } {
  if (!Number.isFinite(heightCm) || heightCm <= 0 || heightCm > 300) {
    throw new Error('Height must be between 1 and 300 cm.');
  }
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 500) {
    throw new Error('Weight must be between 1 and 500 kg.');
  }

  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  const bmi = Math.round(raw * 10) / 10;

  let category: BmiCategory;
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal weight';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obese';

  return { bmi, category };
}
