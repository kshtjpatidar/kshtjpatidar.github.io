import type { RequestHandler } from 'express';


import { loginSchema, registerSchema } from '../domain/authSchemas.js';
import { AuthService } from '../services/authService.js';
import { validationError } from './validationError.js';

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
}


/** Maps auth requests to service calls and HTTP responses. */
export function createAuthController(authService: AuthService): AuthController {
  return {
    register: async (request, response) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        throw validationError(parsed.error.issues);
      }

      const user = await authService.register(parsed.data);
      response.status(201).json({ user });
    },
    login: async (request, response) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        throw validationError(parsed.error.issues);
      }

      const result = await authService.login(parsed.data);
      response.json(result);
    },
  };
}
