import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, registerUser, createRetro } from './helpers.js';

describe('a finished retro is read-only for its owner too', () => {
  let owner, base, columns, entryId;
  const asOwner = (req) => req.set('Authorization', `Bearer ${owner.token}`);

  beforeAll(async () => {
    owner = await registerUser('lock-owner');
    const retro = await createRetro(owner, 'Locked Retro', ['A', 'B']);
    base = `/api/retros/${retro.id}`;
    columns = (await request(app).get(base)).body.columns;
    const entry = await request(app).post(`${base}/entries`).send({ column_id: columns[0].id, text: 'Keep me', participant_id: 'lock-guest' });
    entryId = entry.body.id;
    await asOwner(request(app).put(`${base}/status`)).send({ status: 'finished' });
  });

  it.each([
    ['edit a note', () => request(app).put(`${base}/entries/${entryId}`).send({ text: 'Changed' })],
    ['move a note', () => request(app).put(`${base}/entries/${entryId}/move`).send({ column_id: columns[1].id })],
    ['delete a note', () => request(app).delete(`${base}/entries/${entryId}`)],
    ['focus a note', () => request(app).put(`${base}/focus`).send({ entry_id: entryId })],
    ['rename a column', () => request(app).put(`${base}/columns/${columns[1].id}`).send({ name: 'Z' })],
    ['add a column', () => request(app).post(`${base}/columns`).send({ name: 'Z' })],
    ['delete a column', () => request(app).delete(`${base}/columns/${columns[1].id}`)]
  ])('refuses to %s', async (_name, call) => {
    expect((await asOwner(call())).status).toBe(409);
  });

  it('left the board as it was, and allows edits again once reopened', async () => {
    const board = (await request(app).get(base)).body;
    expect(board.columns.map(c => c.name)).toEqual(['A', 'B']);
    expect(board.columns[0].entries.map(e => e.text)).toEqual(['Keep me']);

    await asOwner(request(app).put(`${base}/status`)).send({ status: 'active' });
    expect((await asOwner(request(app).put(`${base}/entries/${entryId}`)).send({ text: 'Changed' })).status).toBe(200);
  });
});
