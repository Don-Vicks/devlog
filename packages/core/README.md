# @devlog/core

Everything behind devlog except the screens: the git hook, AI drafting, secret removal, the SQLite queue, posting and the command line. It works on its own, without the Mac app. Setup and commands are in the [main README](../../README.md).

```text
src/
  cli.ts         the devlog command
  pipeline.ts    commit -> draft
  config/        .devlog.yml and .env loading
  extraction/    reads the commit and works out the project name
  redaction/     removes secrets and blocked names
  generation/    prompts, AI models, voice rules, images
  daily/         one draft for a whole day
  queue/         Telegram alerts and bot
  publish/       X and LinkedIn login, image upload, posting
  hooks/         installs the git hook
  db/            SQLite schema and queries
test/            privacy, posting and hook tests
voice/profiles/  writing styles, also editable in the app
```

```bash
npm run build -w @devlog/core
npm test
```

Shared types live in `src/types.ts`, and `src/index.ts` is the public API used by the app.
