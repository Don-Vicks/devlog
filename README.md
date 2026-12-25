# devlog

**You commit. It writes the post.**

Devlog is a Mac app that watches your git repos. Each time you commit, it reads the change, drafts a post for X or LinkedIn in your writing style, and waits for you to approve it. Nothing goes out without you.

![The devlog film: a commit becomes a draft, then a post](docs/images/devlog-film.gif)

## Why I built it

Every developer hears the same advice: build in public. I would spend the day shipping, then sit down at night to post about it and hit a wall. Most days I posted nothing.

But the story was already written down, in my commits. Devlog starts there.

![The review queue with sample drafts](docs/images/queue.png)

## What it does

- **Drafts from commits.** A git hook picks up each commit. X and LinkedIn each get their own draft, and bigger commits become X threads.
- **Sounds like you.** You set the voice rules, and it learns from the edits you make before approving.
- **You approve everything.** Approve, edit, reject or rewrite in the app, the terminal or Telegram.
- **Posts for you.** Connect X or LinkedIn and approved drafts from public repos go straight out. Login tokens stay in your Mac's keychain.
- **Adds a picture.** It can turn the best few lines of a commit into a code image, or make a simple text card.
- **Sums up the day.** `npm run cli daily` turns a day of commits into one draft.

## Your code and your privacy

You choose how each repo is treated in its `.devlog.yml`:

| Repo | What the AI reads | Which AI |
|---|---|---|
| `public` | Commit message and code changes, with common kinds of keys and passwords removed first | Gemini, with Groq as backup |
| `private` or `client` | Commit message and file names, never the code | Ollama, on your own machine |

- A repo with no `.devlog.yml` is treated as private. A mistake in the file stops the draft; it never falls back to public.
- Edits you make to private drafts are never used as examples for the cloud AI.
- Drafts from private repos are never posted for you.
- Secret removal works by matching known patterns, so it can miss an unusual one. Read each draft before you approve it.
- If you turn on Telegram, draft text is sent there, including drafts from private repos.

## Try it

You need a Mac, [Node.js](https://nodejs.org) 20 or newer, and git. There is no installer yet, so it runs from source.

**1. Get it running**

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

Open `~/.devlog/.env` and add a [Gemini key](https://aistudio.google.com/apikey) or a [Groq key](https://console.groq.com/keys). One is enough. Code images need the Groq key.

For private repos, install [Ollama](https://ollama.com) and run `ollama pull llama3.1:8b`. No key needed.

**3. Watch a repo**

```bash
npm run cli install /path/to/your/repo
```

It asks for a name, whether the repo is public or private, and where you post.

**4. Open the app and commit something**

```bash
npm run dev
```

Your draft shows up in the queue. If it doesn't, look in `~/.devlog/hook.log`.

**5. Connect your accounts (optional)**

The Accounts tab walks you through it. You need your own X or LinkedIn developer app, and X charges for posts made through its API. Without a connected account, approve a draft and copy the text yourself.

## From the terminal

```bash
npm run cli queue                          # see waiting drafts
npm run cli approve 3                      # approve draft 3
npm run cli -- approve 3 -e "New text"     # edit, then approve
npm run cli reject 3
npm run cli retry 3                        # put a failed post back in the queue
npm run cli daily                          # one draft for today's work
npm run cli bot                            # review from Telegram
```

## Not done yet

- A packaged app you can download
- Facebook and Instagram
- Learning from how your posts perform

## Inside

| Package | What it is |
|---|---|
| [`packages/core`](packages/core) | Git hook, AI drafting, secret removal, posting, command line |
| [`packages/electron`](packages/electron) | The Mac app and menu bar icon |
| [`packages/dashboard`](packages/dashboard) | The screens, in React |

`npm test` checks the privacy rules, secret removal and posting against a fake network. More detail: [setup](docs/CONFIGURATION_AND_SETUP.md), [architecture](docs/ARCHITECTURE.md), [troubleshooting](docs/TROUBLESHOOTING.md).

## License

[MIT](LICENSE). Built by [Victor Shallangwa](https://github.com/Don-Vicks).
