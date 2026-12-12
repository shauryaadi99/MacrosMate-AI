const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_CALORIE_ADJUSTMENT = {
  weight_loss: -450,
  maintenance: 0,
  muscle_gain: 300,
};

/**
 * Calculates Mifflin-St Jeor BMR, TDEE, and suggested macro/water targets
 * from user biometrics and fitness goals.
 */
export function calculateSuggestedTargets({
  age,
  heightCm,
  currentWeightKg,
  gender = 'prefer_not_to_say',
  activityLevel = 'moderate',
  fitnessGoal = 'maintenance',
}) {
  const baseBmr = 10 * currentWeightKg + 6.25 * heightCm - 5 * age;

  let bmr;
  if (gender === 'male') {
    bmr = baseBmr + 5;
  } else if (gender === 'female') {
    bmr = baseBmr - 161;
  } else {
    // Midpoint offset when gender is not specified
    bmr = baseBmr - 78;
  }

  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.moderate;
  const tdee = Math.round(bmr * multiplier);

  const adjustment = GOAL_CALORIE_ADJUSTMENT[fitnessGoal] ?? 0;
  const minSafeCalories = gender === 'male' ? 1500 : 1200;
  const caloriesTarget = Math.max(minSafeCalories, Math.round(tdee + adjustment));

  // Protein: higher ratio per kg for muscle gain / fat-loss retention
  const proteinPerKg =
    fitnessGoal === 'muscle_gain' ? 2.0 : fitnessGoal === 'weight_loss' ? 1.8 : 1.6;
  const rawProteinG = Math.round(currentWeightKg * proteinPerKg);
  const maxProteinG = Math.round((caloriesTarget * 0.4) / 4);
  const proteinTargetG = Math.max(40, Math.min(rawProteinG, maxProteinG));

  // Fat: 25% of total calories (27% during maintenance)
  const fatShare = fitnessGoal === 'maintenance' ? 0.27 : 0.25;
  const fatTargetG = Math.max(25, Math.round((caloriesTarget * fatShare) / 9));

  // Carbs: remainder of calorie budget
  const remainingCalories = Math.max(
    120,
    caloriesTarget - proteinTargetG * 4 - fatTargetG * 9
  );
  const carbsTargetG = Math.round(remainingCalories / 4);

  const fibreTargetG = Math.max(20, Math.round((caloriesTarget / 1000) * 14));
  const sugarLimitG = Math.max(25, Math.round((caloriesTarget * 0.1) / 4));
  const waterTargetMl = Math.min(
    5000,
    Math.max(1500, Math.round((currentWeightKg * 35) / 50) * 50)
  );

  return {
    bmr: Math.round(bmr),
    tdee,
    caloriesTarget,
    proteinTargetG,
    carbsTargetG,
    fatTargetG,
    fibreTargetG,
    sugarLimitG,
    waterTargetMl,
  };
}
