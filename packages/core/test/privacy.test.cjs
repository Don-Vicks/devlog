const assert = require('node:assert/strict');
const { beforeEach, test } = require('node:test');
const { calls, core, gemini, groq, makeRepo, ollama, reset } = require('./setup.cjs');

const isLocal = (call) => call.url.startsWith('http://localhost:11434/');

const anyModel = (call) => {
  if (isLocal(call)) return ollama('a local draft');
  if (call.url.includes('googleapis')) return gemini('a cloud draft');
  return groq('a cloud draft');
};

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-gemini';
  process.env.GROQ_API_KEY = 'test-groq';
  reset(anyModel);
});

for (const visibility of ['private', 'client', 'PRIVATE ']) {
  test(`a "${visibility}" repo only talks to the local model, and never sends code`, async () => {
    const dir = makeRepo(`local-${visibility.length}-${visibility.trim()}`, `visibility: "${visibility}"\n`, 'app.ts', 'const hidden = "MARKER_CODE";\n');
    const [post] = await core.processCommit(dir);
    assert.equal(post.content, 'a local draft');
    assert.ok(calls.length > 0 && calls.every(isLocal));
    assert.ok(calls.every((call) => !call.body.includes('MARKER_CODE')));
  });
}

test('a repo with no .devlog.yml is treated as private', async () => {
  await core.processCommit(makeRepo('no-config', null));
  assert.ok(calls.length > 0 && calls.every(isLocal));
});

test('a broken or misspelled config stops, instead of falling back to public', async () => {
  await assert.rejects(core.processCommit(makeRepo('broken', 'visibility: [private\n')), /Could not read/);
  await assert.rejects(core.processCommit(makeRepo('typo', 'visibility: privat\n')), /visibility must be/);
  assert.equal(calls.length, 0);
});

test('edits made to private drafts never reach the cloud model', async () => {
  const [secret] = await core.processCommit(makeRepo('client-work', 'visibility: client\n'));
  await core.approveAndMaybePublish(secret.id, 'MARKER_CLIENT_EDIT');
  const open = makeRepo('open-work', 'visibility: public\nplatforms: [linkedin]\n');
  const [draft] = await core.processCommit(open);
  const db = core.getDb();
  core.setPostStatus(db, draft.id, 'approved', 'MARKER_PUBLIC_EDIT');
  db.close();

  calls.length = 0;
  await core.processCommit(open);
  assert.ok(calls.some((call) => call.body.includes('MARKER_PUBLIC_EDIT')));
  assert.ok(calls.every((call) => !call.body.includes('MARKER_CLIENT_EDIT')));
});

test('secrets are removed from the code and the commit message', () => {
  const secrets = [
    'GROQ_API_KEY=' + 'gsk_' + 'a1B2'.repeat(8),
    'gsk_' + 'a1B2'.repeat(8),
    'sk-proj-' + 'a1B2'.repeat(8),
    'ghp_' + 'a1B2'.repeat(9),
    'sk_live_' + 'a1B2'.repeat(6),
    '123456789:' + 'AAbbC'.repeat(7),
    'AKIA' + 'ABCD1234'.repeat(2),
    'postgres://admin:hunter2@db.example.com/app',
    'const password = "correct-horse-battery"',
    '"api_key": "abcdef123456"',
    '/Users/someone/work',
  ];
  for (const secret of secrets) {
    assert.ok(!core.redact(`+  ${secret}`).clean.includes(secret), `not redacted: ${secret.slice(0, 12)}`);
  }
  const code = '+ const total = items.reduce((sum, item) => sum + item.price, 0);\n+ // task-runner-configuration-helper';
  assert.equal(core.redact(code).clean, code);
});

test('Groq takes over when Gemini fails, and either key works alone', async () => {
  const dir = makeRepo('fallback', 'visibility: public\nplatforms: [linkedin]\n');
  reset((call) => (call.url.includes('googleapis') ? { status: 503, body: 'busy' } : groq('from groq')));
  assert.equal((await core.processCommit(dir))[0].content, 'from groq');

  delete process.env.GROQ_API_KEY;
  await assert.rejects(core.processCommit(dir), /Gemini API error: 503/);
  reset(() => gemini('from gemini'));
  assert.equal((await core.processCommit(dir))[0].content, 'from gemini');

  delete process.env.GEMINI_API_KEY;
  await assert.rejects(core.processCommit(dir), /No AI key found/);
});
