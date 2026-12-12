import type { ErrorRequestHandler } from 'express';
import { AppError } from '../domain/appError.js';
import { ERROR_CODES } from '../domain/errorCodes.js';

function bodyParserError(error: unknown): AppError | undefined {
  if (!(error instanceof Error) || !('type' in error)) {
    return undefined;
  }
  if (error.type === 'entity.parse.failed') {
    return new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Malformed JSON request body.');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body exceeds 100kb.');
  }
  return undefined;
}

/** Converts application and unexpected errors into the documented JSON response. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const appError = error instanceof AppError ? error : bodyParserError(error);
  if (appError) {
    const details = appError.details === undefined ? {} : { details: appError.details };
    response.status(appError.status).json({
      error: {
        code: appError.code,
        message: appError.message,
        ...details,
      },
    });
    return;
  }

  response.status(500).json({
    error: {
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: 'An unexpected error occurred.',
    },
  });
};
