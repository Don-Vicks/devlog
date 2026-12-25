const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { beforeEach, test } = require('node:test');
const { calls, core, gemini, home, keychain, makeRepo, reset } = require('./setup.cjs');

let repo;

function connectX(expiresInMs) {
  keychain.set('x-token', 'old-token');
  keychain.set('x-refresh', 'refresh-token');
  const db = core.getDb();
  core.upsertAccount(db, {
    platform: 'x', handle: 'me', tokenRef: 'x-token', refreshTokenRef: 'x-refresh',
    expiryAt: new Date(Date.now() + expiresInMs).toISOString(),
  });
  db.close();
}

function xApi(call) {
  if (call.url.endsWith('/oauth2/token')) return { body: { access_token: 'new-token', refresh_token: 'r2', expires_in: 7200 } };
  if (call.url.endsWith('/media/upload')) return { body: { data: { id: 'media-1' } } };
  if (call.url.endsWith('/tweets')) return { status: 201, body: { data: { id: String(calls.length) } } };
  return { status: 404, body: 'unexpected' };
}

async function draft(platforms, extra) {
  reset(() => gemini('a draft'));
  repo ??= makeRepo('posting', `visibility: public\nplatforms: [x, linkedin]\n`);
  const posts = await core.processCommit(repo);
  const post = posts.find((p) => p.platform === platforms);
  const db = core.getDb();
  for (const [column, value] of Object.entries(extra ?? {})) {
    db.prepare(`UPDATE posts SET ${column} = ? WHERE id = ?`).run(value, post.id);
  }
  db.close();
  reset(xApi);
  return post;
}

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.X_CLIENT_ID = 'client';
  process.env.X_CLIENT_SECRET = 'secret';
});

test('an expired X login is refreshed before the image goes up, using the client secret', async () => {
  connectX(-1000);
  const image = path.join(home, 'shot.png');
  fs.writeFileSync(image, 'png');
  const post = await draft('x', { media_path: image });
  const result = await core.approveAndMaybePublish(post.id);

  assert.equal(result.status, 'posted');
  assert.deepEqual(calls.map((c) => c.url), [
    'https://api.x.com/2/oauth2/token',
    'https://api.x.com/2/media/upload',
    'https://api.x.com/2/tweets',
  ]);
  assert.equal(calls[0].headers.Authorization, `Basic ${Buffer.from('client:secret').toString('base64')}`);
  assert.equal(calls[1].headers.Authorization, 'Bearer new-token');
  assert.equal(JSON.parse(calls[1].body).media, Buffer.from('png').toString('base64'));
  assert.deepEqual(JSON.parse(calls[2].body).media.media_ids, ['media-1']);
  assert.equal(fs.existsSync(image), false);
});

test('approving an X draft posts the edited thread to X only', async () => {
  connectX(3_600_000);
  const post = await draft('x', { thread_parts: JSON.stringify(['one', 'two']) });
  await core.approveAndMaybePublish(post.id, 'one, edited');
  const sent = calls.map((c) => JSON.parse(c.body));
  assert.ok(calls.every((c) => c.url === 'https://api.x.com/2/tweets'));
  assert.deepEqual(sent.map((s) => s.text), ['one, edited', 'two']);
  assert.equal(sent[1].reply.in_reply_to_tweet_id, '1');
});

test('a refused image marks the draft failed and says how to fix it', async () => {
  connectX(3_600_000);
  const image = path.join(home, 'refused.png');
  fs.writeFileSync(image, 'png');
  const post = await draft('x', { media_path: image });
  reset(() => ({ status: 403, body: 'missing scope' }));
  await assert.rejects(core.approveAndMaybePublish(post.id), /reconnect X/);
  const db = core.getDb();
  assert.equal(db.prepare('SELECT status FROM posts WHERE id = ?').get(post.id).status, 'failed');
  db.close();
  assert.ok(fs.existsSync(image));
});

test('approving a private draft never posts it', async () => {
  const dir = makeRepo('quiet', 'visibility: private\nplatforms: [x]\n');
  reset(() => ({ body: { response: 'a local draft' } }));
  const [post] = await core.processCommit(dir);
  reset(xApi);
  assert.equal((await core.approveAndMaybePublish(post.id)).status, 'approved');
  assert.equal(calls.length, 0);
});
