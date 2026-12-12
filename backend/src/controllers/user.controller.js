import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function onboarding(req, res) {
  const result = await userService.completeOnboarding(req.userId, req.body);
  return sendSuccess(res, 200, 'Onboarding completed and targets calculated', result);
}

export async function updateProfile(req, res) {
  const result = await userService.updateProfile(req.userId, req.body);
  return sendSuccess(res, 200, 'Profile updated successfully', result);
}

export async function getGoals(req, res) {
  const dailyGoal = await userService.getDailyGoals(req.userId);
  return sendSuccess(res, 200, 'Daily goals fetched', { dailyGoal });
}

export async function updateGoals(req, res) {
  const dailyGoal = await userService.updateDailyGoals(req.userId, req.body);
  return sendSuccess(res, 200, 'Daily goals updated successfully', { dailyGoal });
}
