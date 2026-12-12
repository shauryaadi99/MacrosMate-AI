import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function register(req, res) {
  const result = await authService.registerUser(req.body);
  return sendSuccess(res, 201, 'Account registered successfully', result);
}

export async function login(req, res) {
  const result = await authService.loginUser(req.body);
  return sendSuccess(res, 200, 'Logged in successfully', result);
}

export async function logout(_req, res) {
  // JWT authentication is stateless so web and mobile clients share the same contract;
  // clients discard their stored token on logout.
  return sendSuccess(res, 200, 'Logged out successfully', { loggedOut: true });
}

export async function me(req, res) {
  const result = await authService.getCurrentUser(req.userId);
  return sendSuccess(res, 200, 'Authenticated user profile fetched', result);
}
