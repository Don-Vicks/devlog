// Fetches a second copy of better-sqlite3 built for Electron, so the app and the
// git hook (which runs on your normal Node) can both work at the same time.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const fromRoot = (id) => require.resolve(id, { paths: [root] });

const electronVersion = require(fromRoot('electron/package.json')).version;
const sqliteDir = path.dirname(fromRoot('better-sqlite3/package.json'));
const sqliteVersion = require(path.join(sqliteDir, 'package.json')).version;

const outDir = path.join(root, 'packages', 'electron', 'native');
const outFile = path.join(outDir, 'better_sqlite3.node');
const stampFile = path.join(outDir, 'version.txt');
const stamp = `electron ${electronVersion} sqlite ${sqliteVersion} ${process.platform}-${process.arch}`;

if (fs.existsSync(outFile) && fs.existsSync(stampFile) && fs.readFileSync(stampFile, 'utf8') === stamp) {
  console.log(`[devlog] SQLite for Electron ${electronVersion} is ready.`);
  process.exit(0);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'devlog-sqlite-'));
try {
  fs.cpSync(sqliteDir, work, { recursive: true, filter: (src) => path.basename(src) !== 'build' });
  const run = (bin, args) => execFileSync(process.execPath, [bin, ...args], { cwd: work, stdio: 'inherit' });
  try {
    run(fromRoot('prebuild-install/bin.js'), [
      '--runtime=electron',
      `--target=${electronVersion}`,
      `--arch=${process.arch}`,
    ]);
  } catch {
    console.log('[devlog] No ready-made build found, compiling one (needs Xcode Command Line Tools)...');
    execFileSync(
      'npx',
      [
        '--yes', 'node-gyp', 'rebuild', '--release',
        `--target=${electronVersion}`,
        `--arch=${process.arch}`,
        '--dist-url=https://electronjs.org/headers',
      ],
      { cwd: work, stdio: 'inherit' }
    );
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.copyFileSync(path.join(work, 'build', 'Release', 'better_sqlite3.node'), outFile);
  fs.writeFileSync(stampFile, stamp);
  console.log(`[devlog] SQLite for Electron ${electronVersion} is ready.`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
