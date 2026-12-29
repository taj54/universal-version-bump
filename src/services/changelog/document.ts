const RELEASE_HEADING_RE = /^## v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/m;
const VERSION_SCAN_RE = /^## v\d+\.\d+\.\d+/m;
const SEPARATOR = '\n---\n\n';

export const DEFAULT_CHANGELOG_HEADER =
  '# Changelog\n\nAll notable changes to this project are documented here.\n\n---\n\n';

export function normalizeNewlines(content: string): string {
  return content.replace(/\r\n/g, '\n');
}

export function extractReleaseTag(changelogContent: string): string | undefined {
  const match = normalizeNewlines(changelogContent).match(RELEASE_HEADING_RE);
  return match ? `v${match[1]}` : undefined;
}

export function hasReleaseVersion(existingChangelog: string, versionTag: string): boolean {
  const escaped = versionTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^## ${escaped}(?:\\b|\\s)`, 'm').test(normalizeNewlines(existingChangelog));
}

export function insertReleaseContent(existingChangelog: string, newContent: string): string {
  const existing = normalizeNewlines(existingChangelog);
  const incoming = normalizeNewlines(newContent);
  const headerIndex = existing.indexOf(SEPARATOR);

  if (headerIndex !== -1) {
    const header = existing.slice(0, headerIndex + SEPARATOR.length);
    const afterHeader = existing.slice(headerIndex + SEPARATOR.length);
    const firstVersionIndex = afterHeader.search(VERSION_SCAN_RE);

    if (firstVersionIndex !== -1) {
      return `${header}${incoming}${afterHeader.slice(firstVersionIndex)}`;
    }
    return `${header}${incoming}`;
  }

  return `${incoming}${existing.trimStart()}`;
}