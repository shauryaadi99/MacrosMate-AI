export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type FitnessGoal = 'weight_loss' | 'maintenance' | 'muscle_gain';
export type DietaryPreference =
  | 'vegetarian'
  | 'non_vegetarian'
  | 'vegan'
  | 'eggetarian'
  | 'pescatarian'
  | 'other';

export type MealType = 'breakfast' | 'lunch' | 'evening_snacks' | 'dinner' | 'custom';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  age: number | null;
  heightCm: number | null;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  gender: Gender;
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
  dietaryPreference: DietaryPreference;
  timezone: string;
  onboardingCompleted: boolean;
  settings: {
    theme: 'dark' | 'light' | 'system';
    aiMode: 'auto' | 'gemini_only' | 'groq_only';
    subtractExerciseCalories: boolean;
    mealReminders?: {
      enabled: boolean;
      breakfastTime: string;
      lunchTime: string;
      dinnerTime: string;
    };
  };
}

export interface DailyGoal {
  _id?: string;
  caloriesTarget: number;
  baseCaloriesTarget?: number;
  proteinTargetG: number;
  carbsTargetG: number;
  fatTargetG: number;
  fibreTargetG: number;
  sugarLimitG: number;
  waterTargetMl: number;
  isCustom: boolean;
}

export interface FoodItem {
  _id?: string;
  name: string;
  quantity: number;
  unit: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre?: number;
  sugar?: number;
  isEstimated?: boolean;
}

export interface MealRecord {
  _id: string;
  mealType: MealType;
  title?: string;
  date: string;
  localDateKey: string;
  imageUrl?: string | null;
  foodItems: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  totalFibre: number;
  totalSugar: number;
  aiProviderUsed: 'gemini' | 'groq' | 'manual';
  notes?: string;
}

export interface DashboardOverview {
  localDateKey: string;
  timezone: string;
  targets: DailyGoal;
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    sugar: number;
  };
  remainingCalories: number;
  waterIntakeMl: number;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  weeklyCalorieAverage: number;
  goalCompletionPct: number;
  trackingStreak: number;
  todayMeals: MealRecord[];
}
