import fs from 'fs';
import path from 'path';

const HOOK_TEMPLATE = `#!/bin/sh
# Installed by devlog — do not edit directly, re-run "devlog install" to update.
# Output goes to a log so the commit never waits for the draft to be written.
mkdir -p "$HOME/.devlog"
node "REPLACE_WITH_CLI_PATH" process-commit "$(git rev-parse --show-toplevel)" >> "$HOME/.devlog/hook.log" 2>&1 < /dev/null &
`;

export function installHook(repoPath: string, cliPath: string): string {
  const hooksDir = path.join(repoPath, '.git', 'hooks');
  if (!fs.existsSync(hooksDir)) {
    throw new Error(`${repoPath} does not look like a git repo (no .git/hooks)`);
  }

  const hookPath = path.join(hooksDir, 'post-commit');
  const content = HOOK_TEMPLATE.replace('REPLACE_WITH_CLI_PATH', cliPath);

  // Keep the user's own hook safe, but don't let a re-install overwrite that backup.
  if (fs.existsSync(hookPath) && !fs.readFileSync(hookPath, 'utf8').includes('Installed by devlog')) {
    fs.copyFileSync(hookPath, `${hookPath}.pre-devlog-backup`);
  }

  fs.writeFileSync(hookPath, content, { mode: 0o755 });
  return hookPath;
}
