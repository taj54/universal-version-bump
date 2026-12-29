import { ParsedCommit, SectionKey } from './types';

const CONVENTIONAL_RE =
  /^(feat|fix|perf|refactor|docs|chore|build|ci|style|test)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i;
const HASH_PREFIX_RE = /^([0-9a-f]{7,40})\s+(.+)$/i;

export function parseCommit(raw: string): ParsedCommit {
  const trimmed = raw.trim();
  const hashMatch = trimmed.match(HASH_PREFIX_RE);
  const hash = hashMatch ? hashMatch[1].slice(0, 7) : undefined;
  const message = hashMatch ? hashMatch[2].trim() : trimmed;

  const convMatch = message.match(CONVENTIONAL_RE);
  if (convMatch) {
    return {
      hash,
      type: convMatch[1].toLowerCase(),
      scope: convMatch[2]?.trim(),
      breaking: Boolean(convMatch[3]) || /BREAKING CHANGE/i.test(message),
      description: convMatch[4].trim(),
    };
  }

  const lower = message.toLowerCase();
  let type = 'other';
  if (lower.startsWith('added') || lower.startsWith('add ')) type = 'feat';
  else if (lower.startsWith('fixed') || lower.startsWith('fix ')) type = 'fix';

  const colonIndex = message.indexOf(':');
  const description = colonIndex > -1 ? message.slice(colonIndex + 1).trim() : message;

  return {
    hash,
    type,
    breaking: /BREAKING CHANGE/i.test(message),
    description,
  };
}

export function mapTypeToSection(type: string): SectionKey {
  switch (type) {
    case 'feat':
      return 'feat';
    case 'fix':
      return 'fix';
    case 'perf':
      return 'perf';
    case 'refactor':
      return 'refactor';
    case 'docs':
      return 'docs';
    case 'chore':
    case 'build':
    case 'ci':
      return 'chore';
    default:
      return 'other';
  }
}