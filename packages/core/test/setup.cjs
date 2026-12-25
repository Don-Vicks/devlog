// Runs the built core against a throwaway home folder, with a fake network and
// a fake keychain. Nothing here can reach a real account or a real AI provider.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'devlog-test-'));
process.env.HOME = home;
for (const key of [
  'GEMINI_API_KEY', 'GEMINI_MODEL', 'GROQ_API_KEY', 'GROQ_MODEL', 'OLLAMA_HOST', 'OLLAMA_MODEL',
  'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'X_CLIENT_ID', 'X_CLIENT_SECRET', 'DEVLOG_BLOCKED_NAMES',
  'DEVLOG_SQLITE_BINDING',
]) delete process.env[key];

const calls = [];
const keychain = new Map();
let respond = () => ({ status: 500, body: 'no fake response set' });

async function fakeFetch(url, init = {}) {
  const call = { url: String(url), headers: init.headers || {}, body: init.body ? String(init.body) : '' };
  calls.push(call);
  const { status = 200, body } = respond(call);
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

const realLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'node-fetch') return Object.assign(fakeFetch, { default: fakeFetch, __esModule: true });
  if (request === 'keytar') {
    const fake = {
      getPassword: async (_service, key) => keychain.get(key) ?? null,
      setPassword: async (_service, key, value) => void keychain.set(key, value),
      deletePassword: async (_service, key) => keychain.delete(key),
    };
    return Object.assign(fake, { default: fake, __esModule: true });
  }
  return realLoad.call(this, request, ...rest);
};

const core = require('../dist/index.js');

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
}

function makeRepo(name, config, file = 'app.ts', content = 'export const answer = 42;\n') {
  const dir = path.join(home, name);
  fs.mkdirSync(dir);
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.name', 'Test');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'core.hooksPath', '.git/hooks');
  if (config) fs.writeFileSync(path.join(dir, '.devlog.yml'), config);
  fs.writeFileSync(path.join(dir, file), content);
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'add the answer');
  return dir;
}

function reset(handler) {
  calls.length = 0;
  respond = handler;
}

const gemini = (text) => ({ body: { candidates: [{ content: { parts: [{ text }] } }] } });
const groq = (text) => ({ body: { choices: [{ message: { content: text } }] } });
const ollama = (text) => ({ body: { response: text } });

process.on('exit', () => fs.rmSync(home, { recursive: true, force: true }));

module.exports = { calls, core, gemini, groq, home, keychain, makeRepo, ollama, reset };
