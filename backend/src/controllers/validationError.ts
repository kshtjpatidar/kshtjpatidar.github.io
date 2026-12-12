import { AppError } from '../domain/appError.js';
import { ERROR_CODES } from '../domain/errorCodes.js';

/** Converts schema issues to the shared validation error response. */
export function validationError(issues: Array<{ path: PropertyKey[]; message: string }>): AppError {
  return new AppError(
    400,
    ERROR_CODES.VALIDATION_ERROR,
    'Request validation failed.',
    issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
  );
}
