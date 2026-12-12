import { ApiError } from '../utils/ApiError.js';
import { verifyAuthToken } from '../services/auth.service.js';
import { User } from '../models/User.model.js';

/**
 * Authenticates incoming requests via Bearer JWT and enforces user isolation.
 */
export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication token is missing');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new ApiError(401, 'Authentication token is missing');
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub);

    if (!user) {
      throw new ApiError(401, 'User account no longer exists');
    }

    req.user = user;
    req.userId = user._id.toString();
    return next();
  } catch (err) {
    if (err instanceof ApiError) {
      return next(err);
    }
    return next(new ApiError(401, 'Invalid or expired authentication token'));
  }
}
