import { mapTypeToSection, parseCommit } from './commitParser';
import {
  ChangelogOptions,
  ParsedCommit,
  SECTION_META,
  SECTION_ORDER,
  SectionKey,
} from './types';

export function formatCommitBullet(
  commit: ParsedCommit,
  repoUrl: string | undefined,
  includeHash: boolean,
): string {
  const scopePrefix = commit.scope ? `**${commit.scope}:** ` : '';
  const breakingBadge = commit.breaking ? ' **(BREAKING)**' : '';
  let suffix = '';

  if (includeHash && commit.hash) {
    suffix = repoUrl
      ? ` ([${commit.hash}](${repoUrl.replace(/\/+$/, '')}/commit/${commit.hash}))`
      : ` (\`${commit.hash}\`)`;
  }

  return `- ${scopePrefix}${commit.description}${breakingBadge}${suffix}`;
}

export function renderChangelogRelease(
  commits: string[],
  newVersion: string,
  options: ChangelogOptions = {},
  dateIso: string = new Date().toISOString().split('T')[0],
): string {
  const cleanVersion = newVersion.replace(/^v/, '');
  const useEmojis = options.useEmojis ?? true;
  const includeHash = options.includeCommitHash ?? true;

  const sections: Record<SectionKey, string[]> = {
    breaking: [],
    feat: [],
    fix: [],
    perf: [],
    refactor: [],
    docs: [],
    chore: [],
    other: [],
  };

  const seen = new Set<string>();

  for (const rawCommit of commits) {
    const parsed = parseCommit(rawCommit);
    if (!parsed.description) continue;

    const dedupeKey = `${parsed.type}:${parsed.scope ?? ''}:${parsed.description.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const bullet = formatCommitBullet(parsed, options.repoUrl, includeHash);

    if (parsed.breaking) {
      sections.breaking.push(bullet);
    }
    sections[mapTypeToSection(parsed.type)].push(bullet);
  }

  const lines: string[] = [`## v${cleanVersion} — ${dateIso}`];

  if (options.repoUrl && options.previousVersion) {
    const prev = options.previousVersion.replace(/^v/, '');
    const compareUrl = `${options.repoUrl.replace(/\/+$/, '')}/compare/v${prev}...v${cleanVersion}`;
    lines.push('', `> Full Changelog: [v${prev}...v${cleanVersion}](${compareUrl})`);
  }

  let hasEntries = false;
  for (const key of SECTION_ORDER) {
    const entries = sections[key];
    if (entries.length === 0) continue;

    hasEntries = true;
    const { title, emoji } = SECTION_META[key];
    const heading = useEmojis ? `### ${emoji} ${title}` : `### ${title}`;
    lines.push('', heading, '', ...entries);
  }

  if (!hasEntries) {
    lines.push('', '- No notable changes recorded.');
  }

  return `${lines.join('\n')}\n\n`;
}