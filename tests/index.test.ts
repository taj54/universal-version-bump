import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as core from '@actions/core';
import { UpdaterService, GitService, ChangelogService } from '../src/services';
import { UpdaterRegistry } from '../src/registry';
import { FileHandler, safeParseJSON } from '../src/utils';
import {
  PlatformDetectionError,
  VersionBumpError,
  FileNotFoundError,
  InvalidManifestError,
} from '../src/errors';

const mockConfig = vi.hoisted(() => ({
  RELEASE_TYPE: 'patch',
  TARGET_PLATFORM: 'node',
  GIT_TAG: true,
  TARGET_PATH: './',
  CHANGELOG_PATH: 'CHANGELOG.md',
  CHANGELOG_MODE: 'auto',
  BUMP_TARGETS: '[]',
  DRY_RUN: false,
}));

// Mock all external dependencies
vi.mock('@actions/core');
vi.mock('../src/services');
vi.mock('../src/registry');
vi.mock('../src/utils');
vi.mock('../src/config', () => mockConfig);

// Mock process.chdir
const chdirSpy = vi.spyOn(process, 'chdir').mockImplementation(() => {});

describe('Main Action Logic', () => {
  let mockUpdaterService: vi.Mocked<UpdaterService>;
  let mockGitService: vi.Mocked<GitService>;
  let mockChangelogService: vi.Mocked<ChangelogService>;
  let mockUpdaterRegistry: vi.Mocked<UpdaterRegistry>;
  let mockFileHandler: vi.Mocked<FileHandler>;

  beforeEach(() => {
    vi.clearAllMocks();
    chdirSpy.mockImplementation(() => {});

    Object.assign(mockConfig, {
      RELEASE_TYPE: 'patch',
      TARGET_PLATFORM: 'node',
      GIT_TAG: true,
      TARGET_PATH: './',
      CHANGELOG_PATH: 'CHANGELOG.md',
      CHANGELOG_MODE: 'auto',
      BUMP_TARGETS: '[]',
      DRY_RUN: false,
    });

    mockUpdaterService = {
      getPlatform: vi.fn(),
      updateVersion: vi.fn(),
    } as unknown as vi.Mocked<UpdaterService>;
    mockGitService = {
      getLatestTag: vi.fn(),
      getCommitsSinceTag: vi.fn(),
      configureGitUser: vi.fn(),
      createReleaseBranch: vi.fn(),
      createPullRequest: vi.fn(),
      createAndPushTag: vi.fn(),
    } as unknown as vi.Mocked<GitService>;
    mockChangelogService = {
      generateChangelog: vi.fn(),
      updateChangelog: vi.fn(),
    } as unknown as vi.Mocked<ChangelogService>;
    mockUpdaterRegistry = {
      loadUpdaters: vi.fn(),
    } as unknown as vi.Mocked<UpdaterRegistry>;
    mockFileHandler = {} as vi.Mocked<FileHandler>;

    vi.mocked(UpdaterService).mockImplementation(function () {
      return mockUpdaterService;
    });
    vi.mocked(GitService).mockImplementation(function () {
      return mockGitService;
    });
    vi.mocked(ChangelogService).mockImplementation(function () {
      return mockChangelogService;
    });
    vi.mocked(UpdaterRegistry).mockImplementation(function () {
      return mockUpdaterRegistry;
    });
    vi.mocked(FileHandler).mockImplementation(function () {
      return mockFileHandler;
    });

    // Default mock return values
    mockUpdaterRegistry.loadUpdaters.mockResolvedValue(undefined);
    mockUpdaterService.getPlatform.mockReturnValue('node');
    mockUpdaterService.updateVersion.mockReturnValue('1.0.1');
    mockGitService.getLatestTag.mockResolvedValue('v1.0.0');
    mockGitService.getCommitsSinceTag.mockResolvedValue(['feat: initial commit']);
    mockChangelogService.generateChangelog.mockReturnValue('Changelog content');
    mockChangelogService.updateChangelog.mockResolvedValue(undefined);
    mockGitService.configureGitUser.mockResolvedValue(undefined);
    (mockGitService.createReleaseBranch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      null,
    );
    mockGitService.createPullRequest.mockResolvedValue('pr_url');
    mockGitService.createAndPushTag.mockResolvedValue(undefined);
    vi.mocked(safeParseJSON).mockReturnValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should run successfully and perform all steps', async () => {
    const { run } = await import('../src/index');
    await run();

    expect(chdirSpy).toHaveBeenCalledWith('./');
    expect(mockUpdaterRegistry.loadUpdaters).toHaveBeenCalled();
    expect(mockUpdaterService.getPlatform).toHaveBeenCalledWith('node');
    expect(core.info).toHaveBeenCalledWith('Detected platform: node');
    expect(mockUpdaterService.updateVersion).toHaveBeenCalledWith('node', 'patch', '[]');
    expect(core.setOutput).toHaveBeenCalledWith('new_version', '1.0.1');
    expect(mockGitService.getLatestTag).toHaveBeenCalled();
    expect(mockGitService.getCommitsSinceTag).toHaveBeenCalledWith('v1.0.0');
    expect(mockChangelogService.generateChangelog).toHaveBeenCalledWith(
      ['feat: initial commit'],
      '1.0.1',
    );
    expect(mockChangelogService.updateChangelog).toHaveBeenCalledWith('Changelog content');
    expect(mockGitService.configureGitUser).toHaveBeenCalled();
    expect(mockGitService.createReleaseBranch).toHaveBeenCalledWith('1.0.1');
    expect(mockGitService.createAndPushTag).toHaveBeenCalledWith('1.0.1');
    expect(core.setFailed).not.toHaveBeenCalled();
  });

  it('should create a release branch and PR if createReleaseBranch returns a branch name', async () => {
    (mockGitService.createReleaseBranch as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(
      'release/1.0.1',
    );

    const { run } = await import('../src/index');
    await run();

    expect(mockGitService.createReleaseBranch).toHaveBeenCalledWith('1.0.1');
    expect(core.info).toHaveBeenCalledWith('✅ Created branch: release/1.0.1');
    expect(mockGitService.createPullRequest).toHaveBeenCalledWith('release/1.0.1', '1.0.1');
    expect(core.info).toHaveBeenCalledWith('✅ PR created: pr_url');
  });

  it('should not create a tag if GIT_TAG is false', async () => {
    mockConfig.GIT_TAG = false;

    const { run } = await import('../src/index');
    await run();

    expect(mockGitService.createAndPushTag).not.toHaveBeenCalled();
  });

  it('should preview changes without mutating changelog or git when DRY_RUN is true', async () => {
    mockConfig.DRY_RUN = true;

    const { run } = await import('../src/index');
    await run();

    expect(core.setOutput).toHaveBeenCalledWith('new_version', '1.0.1');
    expect(mockChangelogService.generateChangelog).toHaveBeenCalledWith(
      ['feat: initial commit'],
      '1.0.1',
    );
    expect(core.info).toHaveBeenCalledWith('[dry-run] Computed version: 1.0.1');
    expect(core.info).toHaveBeenCalledWith('[dry-run] Would update changelog at: CHANGELOG.md');
    expect(core.info).toHaveBeenCalledWith('[dry-run] Would create and push tag for v1.0.1');

    expect(mockChangelogService.updateChangelog).not.toHaveBeenCalled();
    expect(mockGitService.configureGitUser).not.toHaveBeenCalled();
    expect(mockGitService.createReleaseBranch).not.toHaveBeenCalled();
    expect(mockGitService.createPullRequest).not.toHaveBeenCalled();
    expect(mockGitService.createAndPushTag).not.toHaveBeenCalled();
    expect(core.setFailed).not.toHaveBeenCalled();
  });

  it('should omit tag preview log in DRY_RUN mode when GIT_TAG is false', async () => {
    mockConfig.DRY_RUN = true;
    mockConfig.GIT_TAG = false;

    const { run } = await import('../src/index');
    await run();

    expect(core.info).not.toHaveBeenCalledWith('[dry-run] Would create and push tag for v1.0.1');
    expect(mockChangelogService.updateChangelog).not.toHaveBeenCalled();
    expect(mockGitService.createAndPushTag).not.toHaveBeenCalled();
    expect(core.setFailed).not.toHaveBeenCalled();
  });

it('should handle PlatformDetectionError', async () => {
    mockUpdaterService.getPlatform.mockImplementation(() => {
      throw new PlatformDetectionError('No platform detected');
    });

    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('Platform detection failed: No platform detected');
  });

  it('should handle VersionBumpError', async () => {
    mockUpdaterService.updateVersion.mockImplementation(() => {
      throw new VersionBumpError('Failed to bump version');
    });

    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('Version bump failed: Failed to bump version');
  });

  it('should handle FileNotFoundError', async () => {
    mockGitService.getLatestTag.mockImplementation(() => {
      throw new FileNotFoundError('File not found');
    });

    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('File not found: File not found');
  });

  it('should handle InvalidManifestError', async () => {
    mockGitService.configureGitUser.mockImplementation(() => {
      throw new InvalidManifestError('Invalid JSON');
    });
    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('Invalid manifest: Invalid JSON');
  });
  
  it('should handle generic Error', async () => {
    mockGitService.configureGitUser.mockImplementation(() => {
      throw new Error('Generic error occurred');
    });

    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('Generic error occurred');
  });

  it('should handle unknown errors', async () => {
    mockGitService.configureGitUser.mockImplementation(() => {
      throw 'unknown error type';
    });

    const { run } = await import('../src/index');
    await run();

    expect(core.setFailed).toHaveBeenCalledWith('unknown error type');
  });
});