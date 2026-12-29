import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ChangelogService } from '../../src/services/changelogService';
import { DEFAULT_CHANGELOG_HEADER } from '../../src/services/changelog';
import { FileHandler } from '../../src/utils/fileHandler';
import { GitService } from '../../src/services/gitService';
import * as core from '@actions/core';
import { FileNotFoundError } from '../../src/errors';

vi.mock('@actions/exec');
vi.mock('../../src/utils/fileHandler');
vi.mock('../../src/services/gitService');
vi.mock('@actions/core');

describe('ChangelogService', () => {
  let changelogService: ChangelogService;
  let fileHandler: FileHandler;
  let gitService: GitService;

  beforeEach(() => {
    vi.clearAllMocks();
    fileHandler = new FileHandler();
    gitService = new GitService();
    changelogService = new ChangelogService(fileHandler, gitService);
  });

  it('should generate a changelog', () => {
    const commits = [
      'a1b2c3d feat: new feature',
      'e4f5a6b fix: a bug fix',
      '1234567 chore: maintenance',
    ];
    const newVersion = '1.1.0';

    const changelog = changelogService.generateChangelog(commits, newVersion, {
      useEmojis: false,
      includeCommitHash: false,
    });

    expect(changelog).toContain('## v1.1.0');
    expect(changelog).toContain('### Features');
    expect(changelog).toContain('- new feature');
    expect(changelog).toContain('### Bug Fixes');
    expect(changelog).toContain('- a bug fix');
    expect(changelog).toContain('### Chores & Dependencies');
    expect(changelog).toContain('- maintenance');
  });

  it('should update the changelog file', async () => {
    const existingChangelog =
      '# Changelog\n\n---\n\nThis is the last change noted info.\n\n## v1.0.0\n\n- Initial release';
    const newContent = '## v1.1.0\n\n- New feature\n\n';
    const expectedContent =
      '# Changelog\n\n---\n\n## v1.1.0\n\n- New feature\n\n## v1.0.0\n\n- Initial release';

    vi.spyOn(fileHandler, 'readFile').mockResolvedValue(existingChangelog);
    const writeFileSpy = vi.spyOn(fileHandler, 'writeFile').mockResolvedValue(undefined);

    await changelogService.updateChangelog(newContent);

    expect(writeFileSpy).toHaveBeenCalledWith('CHANGELOG.md', expectedContent);
  });

  it('should not update the changelog file if the version already exists', async () => {
    const existingChangelog = '## v1.1.0 — 2025-08-26\n\n### ✨ Features\n\n- existing feature\n\n';
    vi.spyOn(fileHandler, 'readFile').mockResolvedValue(existingChangelog);
    const writeFileSpy = vi.spyOn(fileHandler, 'writeFile').mockResolvedValue(undefined);
    const coreInfoSpy = vi.spyOn(core, 'info').mockImplementation(() => { });

    const newChangelog = '## v1.1.0 — 2025-08-26\n\n### 🐛 Bug Fixes\n\n- a bug fix\n\n';
    await changelogService.updateChangelog(newChangelog);

    expect(writeFileSpy).not.toHaveBeenCalled();
    expect(coreInfoSpy).toHaveBeenCalledWith('Changelog for v1.1.0 already exists. Skipping.');
  });

  it('should create a minimal changelog if the file does not exist', async () => {
    vi.spyOn(fileHandler, 'readFile').mockRejectedValue(new FileNotFoundError('File not found'));
    const writeFileSpy = vi.spyOn(fileHandler, 'writeFile').mockResolvedValue(undefined);
    const newChangelog = '## v1.1.0\n\n- New feature';

    await changelogService.updateChangelog(newChangelog);

    expect(writeFileSpy).toHaveBeenCalledWith(
      'CHANGELOG.md',
      `${DEFAULT_CHANGELOG_HEADER}${newChangelog}`,
    );
  });

  it('should throw FileNotFoundError if changelog mode is fail and the file does not exist', async () => {
    const changelogPath = 'CHANGELOG.md';
    changelogService = new ChangelogService(fileHandler, gitService, changelogPath, 'fail');
    vi.spyOn(fileHandler, 'readFile').mockRejectedValue(new FileNotFoundError('File not found'));

    await expect(changelogService.updateChangelog('## v1.1.0\n\n- New feature')).rejects.toThrow(
      new FileNotFoundError(`Changelog file not found at ${changelogPath}`),
    );
  });
});