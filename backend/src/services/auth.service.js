import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { User } from '../models/User.model.js';
import { DailyGoal } from '../models/DailyGoal.model.js';
import { ApiError } from '../utils/ApiError.js';

const SALT_ROUNDS = 10;

/**
 * Signs a JWT for the authenticated user.
 * Compatible with both web clients and React Native SecureStore.
 * @param {import('../models/User.model.js').User} user
 * @returns {string}
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

/**
 * Verifies a JWT string and returns the decoded payload.
 * @param {string} token
 */
export function verifyAuthToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

/**
 * Registers a new user account and creates baseline daily goals.
 */
export async function registerUser({ name, email, password, timezone = 'UTC' }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    timezone,
  });

  const dailyGoal = await DailyGoal.create({
    userId: user._id,
    caloriesTarget: 2000,
    proteinTargetG: 120,
    carbsTargetG: 230,
    fatTargetG: 65,
    fibreTargetG: 28,
    sugarLimitG: 50,
    waterTargetMl: 2500,
    isCustom: false,
  });

  const token = signAuthToken(user);

  return {
    token,
    user: user.toPublicJSON(),
    dailyGoal,
  };
}

/**
 * Authenticates a user with email and password.
 */
export async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const dailyGoal = await DailyGoal.findOne({ userId: user._id });
  const token = signAuthToken(user);

  return {
    token,
    user: user.toPublicJSON(),
    dailyGoal,
  };
}

/**
 * Returns the authenticated user's profile and active daily goals.
 */
export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const dailyGoal = await DailyGoal.findOne({ userId: user._id });
  return {
    user: user.toPublicJSON(),
    dailyGoal,
  };
}
