# Devlog Configuration & Setup Guide

This guide details how to configure the Devlog workspace, set up local repositories, customize voice profiles, and manage environment variables.

---

## 1. Repository Configuration (`.devlog.yml`)

Each repository watched by Devlog should have a `.devlog.yml` configuration file in its root directory. This tells Devlog how to handle commits, what name to display, and where to generate social drafts.

### Example Configuration

```yaml
# Copy to the root of your repository as .devlog.yml

project_name: Padi              # Name displayed in Devlog dashboard (always overrides auto-detection)
visibility: public               # Options: public | private | client
project_tag: "#PadiApp"          # Appended to the end of your generated posts
voice_profile: default           # The markdown voice profile to use (e.g. 'default' matches voice/profiles/default.md)
platforms:
  - x
  - linkedin                     # Un-comment to generate drafts for multiple platforms
```

### Visibility Contexts
Devlog respects the privacy of your work by supporting three distinct visibility levels:

*   **`public`**: Devlog removes known secrets from the code changes, then sends them with the commit message to Gemini or Groq.
*   **`private` / `client`**: Devlog **never** reads your code changes. It gives the commit message, and file names for daily summaries, to Ollama on your own machine. You can add a plain summary to the commit for a better draft:
    ```bash
    git commit -m "fix: database transaction lock issue [[summary: resolved a deadlock occurring during rapid user sign-ups]]"
    ```

If a repo has no `.devlog.yml`, or the file doesn't set `visibility`, it is treated as `private`. If the file can't be read or has an unknown visibility, Devlog stops and writes no draft.

---

## 2. Secrets & Content Redaction

Before any code diff is sent to LLMs (even for public repositories), the `@devlog/core` pipeline runs it through an automated redaction engine to purge sensitive information.

### What gets removed
*   **Keys and tokens**: OpenAI, Anthropic, Google, Groq, AWS, GitHub, Stripe, Slack and Telegram formats, and private key blocks.
*   **Assignments**: lines like `API_KEY=...`, and quoted values such as `password = "..."`.
*   **Addresses**: database connection strings, local and internal URLs, and your home folder path.
*   **Names you choose**: set `DEVLOG_BLOCKED_NAMES=Acme,Project Falcon` in `~/.devlog/.env`.

This matches known patterns, so it can miss an unusual secret. Read each draft before you approve it.

---

## 3. Custom Voice Profiles

Devlog models its writing style on voice profiles stored under `packages/core/voice/profiles/` (or in the packaged environment, `Resources/core/voice/profiles/`). 

### Creating a Profile
To create a custom writing style (e.g., `founder` or `technical-writer`), write a markdown profile file:

1.  Place the new profile in `packages/core/voice/profiles/founder.md`.
2.  Update your repository's `.devlog.yml`:
    ```yaml
    voice_profile: founder
    ```

### Structure of a Voice Profile Markdown

A profile contains explicit instructions for tone, structure, formatting, and banned words. Here is the recommended structure:

```markdown
# Voice Rules — Founder Style

## Voice
- Casual, transparent, highly personal.
- Focus on why decisions are made, not just what lines changed.
- Avoid sounding overly formal or academic.

## Banned Phrases
- "Excited to announce"
- "Thrilled to share"
- "Game-changer"

## Formatting
- No emojis.
- Limit output to 1 target platform tag.
- Short, punchy sentences.
```

---

## 4. AI Provider Configurations

| Provider | Used for | Setting | Model (change with) |
|---|---|---|---|
| **Gemini** | Public repos, tried first | `GEMINI_API_KEY` | `gemini-flash-latest` (`GEMINI_MODEL`) |
| **Groq** | Public repos when Gemini fails or has no key, and picking the lines for code images | `GROQ_API_KEY` | `openai/gpt-oss-120b` (`GROQ_MODEL`) |
| **Ollama** | Private and client repos | `OLLAMA_HOST` (no key) | `llama3.1:8b` (`OLLAMA_MODEL`) |

### Environment file
Keep your settings in `~/.devlog/.env`, starting from [`packages/core/.env.example`](../packages/core/.env.example). A `.env` in the project root or in `packages/core` also works, and fills in anything the first file is missing.

---

## 5. SQLite and Electron

Devlog stores drafts with `better-sqlite3`, which needs one build for your normal Node (the git hook and commands) and another for Electron (the app). `npm run dev` fetches the Electron one into `packages/electron/native`, so both can run at the same time. To do it by hand:

```bash
npm run rebuild-native
```
