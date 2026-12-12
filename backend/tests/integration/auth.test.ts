import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/testContext.js';

const jwtSecret = 'test-secret-that-is-longer-than-32-characters';
const credentials = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'correct-horse-battery',
};

let testContext: TestContext | undefined;

function context(): TestContext {
  if (!testContext) {
    throw new Error('Test context was not initialized.');
  }
  return testContext;
}

beforeEach(() => {
  testContext = createTestContext();
});

afterEach(() => {
  testContext?.cleanup();
  testContext = undefined;
});

describe('POST /api/auth/register', () => {
  it('registers a user with a normalized email and no password fields in the response', async () => {
    const response = await request(context().app)
      .post('/api/auth/register')
      .send({ ...credentials, email: ' ADA@Example.com ' })
      .expect(201);

    expect(response.body.user).toMatchObject({
      name: credentials.name,
      email: 'ada@example.com',
      role: 'user',
    });
    expect(response.body.user.id).toEqual(expect.any(Number));
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('passwordHash');

    const row = context().db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(response.body.user.id) as { password_hash: string } | undefined;

    if (!row) {
      throw new Error('Registered user was not persisted.');
    }
    expect(row.password_hash).not.toBe(credentials.password);
    await expect(bcrypt.compare(credentials.password, row.password_hash)).resolves.toBe(true);
  });

  it('ignores an attempted admin role assignment', async () => {
    const response = await request(context().app)
      .post('/api/auth/register')
      .send({ ...credentials, role: 'admin' })
      .expect(201);

    const row = context().db
      .prepare('SELECT role FROM users WHERE id = ?')
      .get(response.body.user.id) as { role: string } | undefined;

    expect(response.body.user.role).toBe('user');
    expect(row?.role).toBe('user');
  });

  it.each([
    { label: 'missing name', body: { email: 'ada@example.com', password: credentials.password }, field: 'name' },
    { label: 'invalid email', body: { ...credentials, email: 'not-an-email' }, field: 'email' },
    { label: 'short password', body: { ...credentials, password: 'short' }, field: 'password' },
  ])('returns a field validation error for $label', async ({ body, field }) => {
    const response = await request(context().app)
      .post('/api/auth/register')
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(response.body.error.details)).toContain(field);
  });

  it('rejects duplicate emails case-insensitively', async () => {
    await request(context().app)
      .post('/api/auth/register')
      .send({ ...credentials, email: 'A@x.com' })
      .expect(201);

    const response = await request(context().app)
      .post('/api/auth/register')
      .send({ ...credentials, email: 'a@x.com' })
      .expect(409);

    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(context().app).post('/api/auth/register').send(credentials).expect(201);
  });

  it('returns a JWT whose subject and role identify the user', async () => {
    const response = await request(context().app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);

    expect(response.body.user).toMatchObject({ email: credentials.email, role: 'user' });
    expect(typeof response.body.token).toBe('string');

    const claims = jwt.verify(response.body.token, jwtSecret, { algorithms: ['HS256'] });
    expect(claims).toMatchObject({
      sub: String(response.body.user.id),
      role: 'user',
    });
  });

  it('uses the same invalid-credentials message for wrong passwords and unknown emails', async () => {
    const wrongPassword = await request(context().app)
      .post('/api/auth/login')
      .send({ email: credentials.email, password: 'wrong-password' })
      .expect(401);
    const unknownEmail = await request(context().app)
      .post('/api/auth/login')
      .send({ email: 'unknown@example.com', password: 'wrong-password' })
      .expect(401);

    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('returns 400 when login fields are missing', async () => {
    const response = await request(context().app)
      .post('/api/auth/login')
      .send({ email: credentials.email })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
