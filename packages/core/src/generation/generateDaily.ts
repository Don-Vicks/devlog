import { routeGeneration, formatExamples } from './generatePost';
import { readVoiceRules } from './voiceRules';
import { redact } from '../redaction/redact';
import { CommitPayload, Platform, Visibility, VoiceExample } from '../types';

export interface GenerateDailyArgs {
  visibility: Visibility;
  projectName: string;
  projectTag: string | null;
  commits: CommitPayload[];
  platform: Platform;
  voiceProfile?: string;
  voiceExamples: VoiceExample[];
}

function getDailyPlatformInstructions(platform: Platform, commitCount: number): string {
  if (platform === 'linkedin') {
    return `Write a LinkedIn post summarizing the day's work. 3-5 short paragraphs.
Structure: the day's theme (what was being built) → the interesting technical work → what was hard → one takeaway.
Weave multiple commits into one narrative where they're related. Don't list commits mechanically.
Include personal context — time spent, what you'd tell someone starting the same thing.
No hashtag stuffing. One project tag max if configured.
No filler closers.`;
  }

  if (commitCount > 3) {
    return `Write a 3-4 part X (Twitter) thread summarizing the day. Each part must stand alone if read out of order.
Part 1: The day's theme — what the work was building toward.
Part 2: The technical approach — what was built, interesting decisions and tools.
Part 3: What went wrong or surprised you.
Part 4: What you learned or would do differently.
Group related commits together; don't list each commit separately.
Return each tweet separated by a line containing only "---".
Keep each part under 280 characters.`;
  }

  return `Write a single X (Twitter) post summarizing the day. Under 280 characters.
Structure: the day's theme (hook) → 1-2 lines of technical depth → one-liner takeaway.
Lead with the day itself, not "here's what I did." No hashtags unless project tag is configured.`;
}

export function buildDailyPrompt(args: GenerateDailyArgs): string {
  const { projectName, projectTag, commits, platform, voiceProfile, voiceExamples } = args;

  const voiceRules = readVoiceRules(voiceProfile);
  const examples = formatExamples(voiceExamples, platform);
  const platformInstructions = getDailyPlatformInstructions(platform, commits.length);

  const activity = commits
    .map((c, i) => {
      const header = `Commit ${i + 1} (${c.hash.slice(0, 7)}): ${c.message}`;
      const files = c.filesChanged.length ? `\nFiles: ${c.filesChanged.join(', ')}` : '';
      const diff = c.diff ? `\n${c.diff.slice(0, 4000)}` : c.manualSummary ? `\nManual summary: ${c.manualSummary}` : '';
      return `${header}${files}${diff}`;
    })
    .join('\n\n');

  return `You are writing a daily build log entry for a developer. Not an announcement. A raw, honest summary of a full day of work across multiple commits.

VOICE RULES:
${voiceRules}

PAST POSTS THIS DEVELOPER ACTUALLY APPROVED (match this style closely):
${examples || '(no examples yet — use the voice rules above as the primary guide)'}

PROJECT: ${projectName}${projectTag ? ` (tag: ${projectTag})` : ''}

DAY'S ACTIVITY (${commits.length} commits, oldest to newest):
${activity.slice(0, 24000)}

YOUR TASK:
Read all the commits. Find the through-line of the day — the overall goal, the progress, the surprises. Synthesize, don't list: group related work into one narrative. Pick the most interesting technical decisions to highlight.

${platformInstructions}

Return ONLY the post content, nothing else — no preamble, no explanation, no markdown formatting.`;
}

export async function generateDailyPost(args: GenerateDailyArgs): Promise<string | string[]> {
  const prompt = buildDailyPrompt(args);
  const rawOutput = await routeGeneration(prompt, args.visibility);
  const { clean } = redact(rawOutput);

  if (args.platform === 'linkedin') return clean;

  if (args.commits.length > 3) {
    return clean.split('---').map((s) => s.trim()).filter(Boolean);
  }
  return clean;
}
