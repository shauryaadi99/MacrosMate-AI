import { User } from '../models/User.model.js';
import { DailyGoal } from '../models/DailyGoal.model.js';
import { WeightLog } from '../models/WeightLog.model.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';
import { calculateSuggestedTargets } from './nutritionCalc.service.js';

/**
 * Completes user onboarding, computes suggested daily targets,
 * and records an initial WeightLog entry.
 */
export async function completeOnboarding(userId, payload) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (payload.name !== undefined) user.name = payload.name;
  user.age = payload.age;
  user.heightCm = payload.heightCm;
  user.currentWeightKg = payload.currentWeightKg;
  user.targetWeightKg = payload.targetWeightKg;
  user.gender = payload.gender ?? user.gender;
  user.activityLevel = payload.activityLevel;
  user.fitnessGoal = payload.fitnessGoal;
  user.dietaryPreference = payload.dietaryPreference;
  if (payload.timezone) user.timezone = payload.timezone;
  user.onboardingCompleted = true;

  await user.save();

  const suggested = calculateSuggestedTargets({
    age: user.age,
    heightCm: user.heightCm,
    currentWeightKg: user.currentWeightKg,
    gender: user.gender,
    activityLevel: user.activityLevel,
    fitnessGoal: user.fitnessGoal,
  });

  const dailyGoal = await DailyGoal.findOneAndUpdate(
    { userId: user._id },
    {
      ...suggested,
      isCustom: false,
    },
    { new: true, upsert: true, runValidators: true }
  );

  // Record initial weight log for today in the user's local timezone
  const now = new Date();
  const localDateKey = toLocalDateKey(now, user.timezone);
  const existingTodayWeight = await WeightLog.findOne({ userId: user._id, localDateKey });
  if (!existingTodayWeight) {
    await WeightLog.create({
      userId: user._id,
      weightKg: user.currentWeightKg,
      date: now,
      localDateKey,
      note: 'Initial onboarding weight',
    });
  }

  return {
    user: user.toPublicJSON(),
    dailyGoal,
    suggestedTargets: suggested,
  };
}

/**
 * Updates user profile and optionally recalculates suggested targets.
 */
export async function updateProfile(userId, payload) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const { recalculateTargets, ...profileFields } = payload;

  const updatableKeys = [
    'name',
    'age',
    'heightCm',
    'currentWeightKg',
    'targetWeightKg',
    'gender',
    'activityLevel',
    'fitnessGoal',
    'dietaryPreference',
    'timezone',
  ];

  for (const key of updatableKeys) {
    if (profileFields[key] !== undefined) {
      user[key] = profileFields[key];
    }
  }

  await user.save();

  let dailyGoal = await DailyGoal.findOne({ userId: user._id });

  const hasRequiredBiometrics =
    user.age !== undefined &&
    user.heightCm !== undefined &&
    user.currentWeightKg !== undefined;

  if (recalculateTargets && hasRequiredBiometrics) {
    const suggested = calculateSuggestedTargets({
      age: user.age,
      heightCm: user.heightCm,
      currentWeightKg: user.currentWeightKg,
      gender: user.gender,
      activityLevel: user.activityLevel,
      fitnessGoal: user.fitnessGoal,
    });

    dailyGoal = await DailyGoal.findOneAndUpdate(
      { userId: user._id },
      { ...suggested, isCustom: false },
      { new: true, upsert: true, runValidators: true }
    );
  }

  return {
    user: user.toPublicJSON(),
    dailyGoal,
  };
}

/**
 * Fetches active daily nutrition goals for the authenticated user.
 */
export async function getDailyGoals(userId) {
  const dailyGoal = await DailyGoal.findOne({ userId });
  if (!dailyGoal) {
    throw new ApiError(404, 'Daily goals not found');
  }
  return dailyGoal;
}

/**
 * Manually customizes daily calorie, macro, and hydration targets.
 */
export async function updateDailyGoals(userId, payload) {
  const dailyGoal = await DailyGoal.findOneAndUpdate(
    { userId },
    {
      ...payload,
      isCustom: true,
    },
    { new: true, upsert: true, runValidators: true }
  );

  return dailyGoal;
}
