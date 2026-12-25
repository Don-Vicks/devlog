# devlog troubleshooting guide

## No draft after a commit

Look at the end of the log. Every commit writes its result there:

```bash
tail -20 ~/.devlog/hook.log
```

---

## better-sqlite3: NODE_MODULE_VERSION mismatch

The git hook and the app use different builds of SQLite.

- **In the app:** delete `packages/electron/native`, then run `npm run dev` again.
- **In the terminal or `hook.log`:** run `npm rebuild better-sqlite3`. This is usually needed after you change your Node version.

---

## LinkedIn OAuth fails with "Invalid OAuth callback"

**Symptom:** After authorizing in the browser, you're redirected to the callback URL but get "Invalid OAuth callback" or "State mismatch"

**Causes:**
1. LinkedIn does **not** support PKCE — uses standard auth code flow with `client_secret`
2. The callback server must be running on `127.0.0.1` (not `localhost`) — LinkedIn's redirect validation is strict
3. The redirect URI in your LinkedIn app dashboard must exactly match `http://127.0.0.1:4321/callback/linkedin`

**Fix:**
1. Go to your app at https://www.linkedin.com/developers/apps
2. Under **Auth** → **Authorized redirect URLs for your app**, add:
   `http://127.0.0.1:4321/callback/linkedin`
3. Make sure "Use PKCE" is **disabled** in the LinkedIn app settings
4. Retry connecting from the Accounts tab

**Scopes required:** `w_member_social profile openid`

---

## LinkedIn posting fails (401 or 403)

**Symptom:** Post is marked as "failed" after approval

**Causes:**
1. **Expired token** — LinkedIn access tokens last ~12 months with no refresh mechanism. Check the account expiry in the DB:
   ```bash
   node -e "const {getDb,listAccounts}=require('./packages/core/dist');const db=getDb();console.log(JSON.stringify(listAccounts(db),null,2));db.close()"
   ```
   If expired, reconnect in the Accounts tab.

2. **Person URN format** — The posting uses OIDC `sub` from `/v2/userinfo` to construct `urn:li:person:{sub}`. This works with LinkedIn's v2 UGC API. If it fails, it's likely a permissions or scope issue.

3. **Media file missing** — If a post has `media_path` but the file was deleted (cleaned up after a previous failed attempt), the post will fail. Reset the post to pending without media:
   ```bash
   node -e "
   const Database = require('better-sqlite3');
   const path = require('path');
   const os = require('os');
   const db = new Database(path.join(os.homedir(), '.devlog', 'devlog.sqlite'));
   db.prepare(\"UPDATE posts SET status='pending', media_path=NULL WHERE id=<postId>\").run();
   db.close();
   "
   ```
   Or use `npm run cli retry <postId>`.

---

## Posting to X fails

- **402 or a credits error:** X charges for posts made through its API. Add credits in the [X Developer Console](https://console.x.com), and see [current prices](https://docs.x.com/x-api/getting-started/pricing). A post with a link costs more.
- **403 when the post has an image:** your account was connected before Devlog asked for image access. Disconnect and reconnect X in the Accounts tab, or remove the image.
- **403 on every post:** set your X app's permissions to "Read and write", then reconnect.

---

## Port 4321 in use (EADDRINUSE)

**Symptom:** OAuth connection fails with "Port 4321 is in use"

**Cause:** A previous OAuth flow didn't shut down cleanly, or another app uses port 4321.

**Fix:**
```bash
lsof -i :4321
kill -9 <PID>
```

Or change the port by setting `X_CALLBACK_PORT` in your `.env`:
```
X_CALLBACK_PORT=4322
```

---

## Electron app shows blank window

**Symptom:** The Electron app launches but the dashboard window is blank

**Causes:**
1. **Dashboard not built** — In dev mode (`npm run dev`), Electron expects Vite dev server on port 5173. If Vite crashed, reload the page or restart with `npm run dev`.
2. **Wrong path in packaged mode** — The dashboard HTML must be at `Resources/dashboard/index.html` in the `.app` bundle. If you modified the `extraResources` config, check the path.

**Fix for dev:**
```bash
# Check Vite is running
lsof -i :5173
# If not, restart
npm run dev
```

**Fix for packaged:** Rebuild the package:
```bash
npm run package
```

---

## `git commit` hangs or is slow

Hooks installed by older versions held the commit open until the draft was written. Reinstall it:

```bash
npm run cli install /path/to/repo
```

To turn the hook off for a repo:

```bash
chmod -x .git/hooks/post-commit
```

---

## AI errors

- **404 or "model not found":** the provider retired that model. Set `GEMINI_MODEL`, `GROQ_MODEL` or `OLLAMA_MODEL` in `~/.devlog/.env` to a current one.
- **401 or 403:** the key is wrong or no longer active. Create a new one.
- **429:** you hit the provider's limit. Wait, or add the other provider's key as a backup.

---

## DB schema changes not taking effect

**Symptom:** New columns or tables aren't appearing

**Cause:** `CREATE TABLE IF NOT EXISTS` won't add columns to existing tables. The DB at `~/.devlog/devlog.sqlite` was created with an old schema.

**Fix:** Either manually add the column:
```bash
sqlite3 ~/.devlog/devlog.sqlite "ALTER TABLE posts ADD COLUMN new_column TEXT;"
```

Or remove the DB (loses all data):
```bash
rm ~/.devlog/devlog.sqlite
```

---

## `npm run rebuild-native` fails

It downloads a ready-made build, and compiles one if there isn't any. Compiling needs the Xcode Command Line Tools:

```bash
xcode-select --install
```
