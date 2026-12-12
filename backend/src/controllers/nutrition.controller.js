import * as nutritionService from '../services/nutrition.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function getDashboard(req, res) {
  const overview = await nutritionService.getDashboardOverview(req.userId);
  return sendSuccess(res, 200, 'Dashboard overview fetched', overview);
}

export async function getDailySummary(req, res) {
  const summary = await nutritionService.getDailyNutritionSummary(req.userId, req.query.date);
  return sendSuccess(res, 200, 'Daily nutrition summary fetched', summary);
}
