import { ApiError } from '../utils/ApiError.js';

/**
 * Validates request body/query/params against a Zod schema.
 * Replaces the validated request segment with the parsed & coerced result.
 * @param {import('zod').ZodSchema} schema
 * @param {'body'|'query'|'params'} [source='body']
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', details));
    }
    req[source] = result.data;
    return next();
  };
}
