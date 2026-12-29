import * as core from '@actions/core';
import { FileNotFoundError } from '../errors';
import { FileHandler } from '../utils/fileHandler';
import {
  ChangelogMode,
  ChangelogOptions,
  DEFAULT_CHANGELOG_HEADER,
  extractReleaseTag,
  hasReleaseVersion,
  insertReleaseContent,
  renderChangelogRelease,
} from './changelog';
import { GitService } from './gitService';

export type { ChangelogMode, ChangelogOptions } from './changelog';

/**
 * Service for managing the changelog file.
 */
export class ChangelogService {
  constructor(
    private fileHandler: FileHandler,
    private gitService: GitService,
    private changelogPath: string = 'CHANGELOG.md',
    private changelogMode: ChangelogMode = 'auto',
  ) {}

  generateChangelog(
    commits: string[],
    newVersion: string,
    options: ChangelogOptions = {},
  ): string {
    return renderChangelogRelease(commits, newVersion, options);
  }

  async updateChangelog(changelogContent: string): Promise<void> {
    let existingChangelog: string;

    try {
      existingChangelog = await this.fileHandler.readFile(this.changelogPath);
    } catch (error: unknown) {
      if (error instanceof FileNotFoundError) {
        if (this.changelogMode === 'fail') {
          throw new FileNotFoundError(`Changelog file not found at ${this.changelogPath}`);
        }
        existingChangelog = DEFAULT_CHANGELOG_HEADER;
      } else {
        throw error;
      }
    }

    const versionTag = extractReleaseTag(changelogContent);
    if (versionTag && hasReleaseVersion(existingChangelog, versionTag)) {
      core.info(`Changelog for ${versionTag} already exists. Skipping.`);
      return;
    }

    const updatedChangelog = insertReleaseContent(existingChangelog, changelogContent);
    await this.fileHandler.writeFile(this.changelogPath, updatedChangelog);
  }
}