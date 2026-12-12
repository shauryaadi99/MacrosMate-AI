import * as mealService from '../services/meal.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function create(req, res) {
  const meal = await mealService.createMeal(req.userId, req.body);
  return sendSuccess(res, 201, 'Meal saved to diary', { meal });
}

export async function list(req, res) {
  const result = await mealService.listMeals(req.userId, req.query);
  return sendSuccess(res, 200, 'Meals fetched', result);
}

export async function getById(req, res) {
  const meal = await mealService.getMealById(req.userId, req.params.id);
  return sendSuccess(res, 200, 'Meal fetched', { meal });
}

export async function update(req, res) {
  const meal = await mealService.updateMeal(req.userId, req.params.id, req.body);
  return sendSuccess(res, 200, 'Meal updated', { meal });
}

export async function remove(req, res) {
  const result = await mealService.deleteMeal(req.userId, req.params.id);
  return sendSuccess(res, 200, 'Meal deleted', result);
}

export async function duplicate(req, res) {
  const meal = await mealService.duplicateMeal(req.userId, req.params.id, req.body || {});
  return sendSuccess(res, 201, 'Meal duplicated', { meal });
}
