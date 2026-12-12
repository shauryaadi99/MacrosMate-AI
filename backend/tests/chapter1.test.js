import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.model.js';
import { DailyGoal } from '../src/models/DailyGoal.model.js';
import { WeightLog } from '../src/models/WeightLog.model.js';
import { computeMealTotals } from '../src/models/foodItem.schema.js';
import { calculateSuggestedTargets } from '../src/services/nutritionCalc.service.js';
import { toLocalDateKey } from '../src/utils/timezone.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

describe('Chapter 1 — Utilities & Domain Calculations', () => {
  it('computes timezone-safe localDateKey across UTC midnight boundaries', () => {
    // 2026-06-15 20:00 UTC is already 2026-06-16 01:30 in Asia/Kolkata (+05:30)
    const utcMoment = new Date('2026-06-15T20:00:00.000Z');
    expect(toLocalDateKey(utcMoment, 'UTC')).toBe('2026-06-15');
    expect(toLocalDateKey(utcMoment, 'Asia/Kolkata')).toBe('2026-06-16');
  });

  it('calculates suggested calorie and macro targets for fitness goals', () => {
    const lossTargets = calculateSuggestedTargets({
      age: 28,
      heightCm: 175,
      currentWeightKg: 80,
      gender: 'male',
      activityLevel: 'moderate',
      fitnessGoal: 'weight_loss',
    });

    const gainTargets = calculateSuggestedTargets({
      age: 28,
      heightCm: 175,
      currentWeightKg: 80,
      gender: 'male',
      activityLevel: 'moderate',
      fitnessGoal: 'muscle_gain',
    });

    expect(lossTargets.caloriesTarget).toBeLessThan(gainTargets.caloriesTarget);
    expect(lossTargets.proteinTargetG).toBeGreaterThanOrEqual(100);
    expect(gainTargets.waterTargetMl).toBeGreaterThanOrEqual(2500);
  });

  it('computes meal nutrition totals from embedded food items', () => {
    const totals = computeMealTotals([
      { name: 'Roti', quantity: 2, unit: 'piece', calories: 210, protein: 6, carbs: 40, fat: 3, fibre: 4, sugar: 1 },
      { name: 'Dal Tadka', quantity: 1, unit: 'bowl', calories: 180, protein: 10, carbs: 24, fat: 5, fibre: 6, sugar: 2 },
    ]);

    expect(totals).toEqual({
      totalCalories: 390,
      totalProtein: 16,
      totalCarbs: 64,
      totalFat: 8,
      totalFibre: 10,
      totalSugar: 3,
    });
  });
});

describe('Chapter 1 — Health, Auth & User Profile APIs', () => {
  it('returns healthy status from GET /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('registers a new user, hashes password, creates baseline goals, and rejects duplicates', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('aarav@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.onboardingCompleted).toBe(false);
    expect(res.body.data.dailyGoal.caloriesTarget).toBe(2000);

    const dbUser = await User.findOne({ email: 'aarav@example.com' }).select('+passwordHash');
    expect(dbUser.passwordHash).toBeTruthy();
    expect(dbUser.passwordHash).not.toBe('Password123!');

    const duplicate = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Duplicate',
      email: 'aarav@example.com',
      password: 'Password123!',
    });
    expect(duplicate.status).toBe(409);
  });

  it('logs in with valid credentials and blocks invalid passwords or missing tokens', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Meera Nair',
      email: 'meera@example.com',
      password: 'StrongPassword99',
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'meera@example.com',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'meera@example.com',
      password: 'StrongPassword99',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('meera@example.com');

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.data.loggedOut).toBe(true);
  });

  it('completes onboarding, calculates targets, logs initial weight, and supports custom goals & profile updates', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Rohan Verma',
      email: 'rohan@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    });
    const token = reg.body.data.token;

    const onboardRes = await request(app)
      .put('/api/v1/users/onboarding')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Rohan Verma',
        age: 26,
        heightCm: 178,
        currentWeightKg: 82,
        targetWeightKg: 74,
        gender: 'male',
        activityLevel: 'moderate',
        fitnessGoal: 'weight_loss',
        dietaryPreference: 'vegetarian',
        timezone: 'Asia/Kolkata',
      });

    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.user.onboardingCompleted).toBe(true);
    expect(onboardRes.body.data.user.dietaryPreference).toBe('vegetarian');
    expect(onboardRes.body.data.dailyGoal.isCustom).toBe(false);
    expect(onboardRes.body.data.dailyGoal.caloriesTarget).toBeGreaterThan(1500);

    const weightLogs = await WeightLog.find({ userId: reg.body.data.user.id });
    expect(weightLogs).toHaveLength(1);
    expect(weightLogs[0].weightKg).toBe(82);

    // Customize targets manually
    const customGoalsRes = await request(app)
      .put('/api/v1/users/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        caloriesTarget: 2100,
        proteinTargetG: 165,
        carbsTargetG: 210,
        fatTargetG: 65,
        waterTargetMl: 3000,
      });

    expect(customGoalsRes.status).toBe(200);
    expect(customGoalsRes.body.data.dailyGoal.isCustom).toBe(true);
    expect(customGoalsRes.body.data.dailyGoal.caloriesTarget).toBe(2100);

    // Update profile without recalculating keeps custom goals
    const profileRes = await request(app)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fitnessGoal: 'muscle_gain',
        recalculateTargets: false,
      });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.fitnessGoal).toBe('muscle_gain');
    expect(profileRes.body.data.dailyGoal.caloriesTarget).toBe(2100);

    // Update profile with recalculateTargets: true updates dailyGoal
    const recalcRes = await request(app)
      .put('/api/v1/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        activityLevel: 'active',
        recalculateTargets: true,
      });
    expect(recalcRes.status).toBe(200);
    expect(recalcRes.body.data.dailyGoal.isCustom).toBe(false);
    expect(recalcRes.body.data.dailyGoal.caloriesTarget).toBeGreaterThan(2100);

    const storedGoals = await DailyGoal.findOne({ userId: reg.body.data.user.id });
    expect(storedGoals.caloriesTarget).toBe(recalcRes.body.data.dailyGoal.caloriesTarget);
  });
});
