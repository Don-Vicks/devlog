<h1 align="center">devlog</h1>

<p align="center"><b>You commit. It writes the post.</b></p>

<p align="center">
  <img src="docs/images/devlog-film.webp" alt="The devlog film: a commit is read, secrets are removed, a draft is written, you approve it, and it is posted" width="100%">
</p>

Every developer hears the same advice: build in public.

I tried. I would spend the whole day shipping, then sit down at night to post about it, and my mind would go blank. What did I do today? Which part is interesting? Most days I posted nothing, and nobody saw the work.

But the story was already written down, in my commits.

So I built Devlog. It is a Mac app that reads each commit, drafts a post in my writing style, and waits for me to approve it. Nothing goes out without me.

## From commit to post

You write this:

```bash
git commit -m "feat: add devlog daily command"
```

Devlog reads the change and drafts something like this:

> Built a daily command for devlog.
> It reads the day's commits and writes one draft, so I can keep shipping and still show up.

You approve it, edit it or reject it.

![The review queue, with one draft for LinkedIn and one for X](docs/images/queue.png)

<p align="center"><sub>The review queue, with sample drafts.</sub></p>

## What it does

- **Writes like you.** You set the voice. It learns from the edits you make before approving.
- **Fits each platform.** X and LinkedIn each get their own draft. Bigger commits become X threads.
- **Waits for your yes.** Approve, edit, rewrite or reject from the app, the terminal or Telegram.
- **Posts for you.** Connect X or LinkedIn, and approved drafts from public repos go straight out.
- **Adds a picture.** A code image from your commit, or a simple text card.
- **Sums up your day.** One command turns a day of commits into a single draft.

## Your private code stays private

This was the part I cared about most, because some of my work belongs to clients.

| Your repo | What the AI sees | Where it runs |
|---|---|---|
| **Public** | Commit message and code changes, with common keys and passwords removed first | Gemini, with Groq as backup |
| **Private or client** | Commit message and file names, never the code | Ollama, on your own machine |

If you don't say which one a repo is, Devlog treats it as private. Drafts from private repos are never posted for you.

<details>
<summary>The small print</summary>

- Secret removal matches known patterns, so it can miss an unusual one. Read each draft before you approve it.
- If a repo's settings have a mistake, Devlog stops. It never falls back to public.
- Edits you make to private drafts are never used as examples for the cloud AI.
- If you turn on Telegram, draft text is sent there, including drafts from private repos.
- Login tokens for X and LinkedIn are kept in your Mac's keychain.

</details>

## Try it

There is no installer yet, so it runs from source on a Mac.

<details>
<summary><b>Set it up</b></summary>

<br>

You need [Node.js](https://nodejs.org) 20 or newer, and git.

**1. Get it**

```bash
git clone https://github.com/Don-Vicks/devlog.git
cd devlog
npm install
npm run build
```

**2. Add an AI key**

```bash
mkdir -p ~/.devlog
cp packages/core/.env.example ~/.devlog/.env
```

Open `~/.devlog/.env` and add a [Gemini key](https://aistudio.google.com/apikey) or a [Groq key](https://console.groq.com/keys). One is enough, but code images need Groq.

For private repos, install [Ollama](https://ollama.com) and run `ollama pull llama3.1:8b`. It needs no key.

**3. Pick a repo to watch**

```bash
npm run cli install /path/to/your/repo
```

**4. Open the app, then commit something**

```bash
npm run dev
```

Your draft appears in the queue. If it doesn't, look in `~/.devlog/hook.log`.

**5. Connect X or LinkedIn, if you want it to post for you**

The Accounts tab walks you through it. You need your own developer app, and X charges for posts made through its API. You can also copy a draft and post it yourself.

</details>

<details>
<summary><b>Use it from the terminal</b></summary>

<br>

```bash
npm run cli queue                          # see waiting drafts
npm run cli approve 3                      # approve draft 3
npm run cli -- approve 3 -e "New text"     # edit, then approve
npm run cli reject 3
npm run cli retry 3                        # put a failed post back in the queue
npm run cli daily                          # one draft for today's work
npm run cli bot                            # review from Telegram
```

</details>

More: [setup guide](docs/CONFIGURATION_AND_SETUP.md) · [how it works inside](docs/ARCHITECTURE.md) · [troubleshooting](docs/TROUBLESHOOTING.md)

## Where it stands

I built most of this in July and August 2026, for myself, and I am sharing it now. Still to come:

- An app you can download
- Facebook and Instagram
- Learning from how your posts perform

Built with TypeScript, Electron, React and SQLite. Run `npm test` to check the privacy, posting and commit hook rules.

If you try it, I would like to hear how it went. [Open an issue](https://github.com/Don-Vicks/devlog/issues) and tell me.

[MIT license](LICENSE) · Built by [Victor Shallangwa](https://github.com/Don-Vicks)
