import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import db from '../server/db.js';
import { app, registerUser } from './helpers.js';

const login = (username, password) => request(app).post('/api/auth/login').send({ username, password });

describe('spaces around a username at sign-in', () => {
  it('ignores stray ones', async () => {
    await registerUser('spacey');
    expect((await login('spacey ', 'password123')).status).toBe(200);
  });

  it('lets an old account whose name really has them sign in', async () => {
    db.prepare("INSERT INTO users (id, username, password_hash, role) VALUES (?, ?, ?, 'user')")
      .run(randomUUID(), ' legacy ', bcrypt.hashSync('legacy-pass', 4));
    const res = await login(' legacy ', 'legacy-pass');
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe(' legacy ');
  });
});

describe('malformed addresses', () => {
  it('answers 400, not 500', async () => {
    expect((await request(app).get('/s/%')).status).toBe(400);
  });
});
