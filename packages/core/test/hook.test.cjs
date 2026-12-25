const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { core, home, makeRepo } = require('./setup.cjs');

test('the hook lets the commit finish straight away and logs the result', async () => {
  const dir = makeRepo('hooked', 'visibility: private\n');
  const slowCli = path.join(home, 'slow-cli.cjs');
  fs.writeFileSync(slowCli, "setTimeout(() => console.log('draft ready', process.argv[2]), 3000);\n");
  core.installHook(dir, slowCli);

  const started = Date.now();
  const commit = spawnSync('git', ['commit', '-q', '--allow-empty', '-m', 'quick'], { cwd: dir, env: process.env });
  assert.equal(commit.status, 0);
  assert.ok(Date.now() - started < 2500, 'the commit waited for the draft');

  await new Promise((resolve) => setTimeout(resolve, 4000));
  assert.match(fs.readFileSync(path.join(home, '.devlog', 'hook.log'), 'utf8'), /draft ready process-commit/);
});

test("installing twice keeps a backup of the user's own hook", () => {
  const dir = makeRepo('own-hook', 'visibility: private\n');
  const hook = path.join(dir, '.git', 'hooks', 'post-commit');
  fs.mkdirSync(path.dirname(hook), { recursive: true });
  fs.writeFileSync(hook, '#!/bin/sh\necho mine\n');
  core.installHook(dir, '/tmp/cli.js');
  core.installHook(dir, '/tmp/cli.js');
  assert.match(fs.readFileSync(`${hook}.pre-devlog-backup`, 'utf8'), /echo mine/);
});
