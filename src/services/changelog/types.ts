export type ChangelogMode = 'auto' | 'fail';

export interface ChangelogOptions {
  repoUrl?: string; // e.g. 'https://github.com/taj54/universal-version-bump'
  previousVersion?: string; // e.g. '1.6.0' (without leading 'v')
  useEmojis?: boolean;
  includeCommitHash?: boolean;
}

export interface ParsedCommit {
  hash?: string;
  type: string;
  scope?: string;
  breaking: boolean;
  description: string;
}

export const SECTION_ORDER = [
  'breaking',
  'feat',
  'fix',
  'perf',
  'refactor',
  'docs',
  'chore',
  'other',
] as const;

export type SectionKey = (typeof SECTION_ORDER)[number];

export const SECTION_META: Record<SectionKey, { title: string; emoji: string }> = {
  breaking: { title: 'Breaking Changes', emoji: '💥' },
  feat: { title: 'Features', emoji: '✨' },
  fix: { title: 'Bug Fixes', emoji: '🐛' },
  perf: { title: 'Performance', emoji: '⚡' },
  refactor: { title: 'Refactoring', emoji: '♻️' },
  docs: { title: 'Documentation', emoji: '📚' },
  chore: { title: 'Chores & Dependencies', emoji: '🔧' },
  other: { title: 'Other Changes', emoji: '📝' },
};