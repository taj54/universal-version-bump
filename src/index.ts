import { UpdaterService, GitService, ChangelogService } from './services';
import { FileHandler } from './utils';
import { UpdaterRegistry } from './registry';
import {
  PlatformDetectionError,
  VersionBumpError,
  FileNotFoundError,
  InvalidManifestError,
} from './errors';
import {
  DRY_RUN,
  RELEASE_TYPE,
  TARGET_PLATFORM,
  GIT_TAG,
  TARGET_PATH,
  CHANGELOG_PATH,
  CHANGELOG_MODE,
  BUMP_TARGETS,
} from './config';

import * as core from '@actions/core';

async function initializeServices() {
  const updaterRegistry = new UpdaterRegistry();
  await updaterRegistry.loadUpdaters();
  const updaterService = new UpdaterService(updaterRegistry);
  const gitService = new GitService('main');
  const fileHandler = new FileHandler();
  if (CHANGELOG_MODE !== 'auto' && CHANGELOG_MODE !== 'fail') {
    throw new Error(`Invalid changelog_mode: ${CHANGELOG_MODE}. Expected 'auto' or 'fail'.`);
  }
  const changelogService = new ChangelogService(
    fileHandler,
    gitService,
    CHANGELOG_PATH,
    CHANGELOG_MODE,
  );
  return {
    updaterRegistry,
    updaterService,
    gitService,
    fileHandler,
    changelogService,
  };
}

export async function run() {
  try {
    process.chdir(TARGET_PATH);
    const releaseType = RELEASE_TYPE;
    const targetPlatform = TARGET_PLATFORM;
    const bumpTargets = BUMP_TARGETS;
    const dryRun = DRY_RUN;

    const { updaterService, gitService, changelogService } = await initializeServices();

    const platform = updaterService.getPlatform(targetPlatform);
    core.info(`Detected platform: ${platform}`);

    core.info(`Bump targets: ${JSON.stringify(bumpTargets)}`);
    const version = updaterService.updateVersion(platform, releaseType, bumpTargets);
    core.setOutput('new_version', version);

    // Generate changelog preview
    const latestTag = await gitService.getLatestTag();
    const commits = await gitService.getCommitsSinceTag(latestTag);
    const changelogContent = changelogService.generateChangelog(commits, version);

    if (dryRun) {
      core.info(`[dry-run] Computed version: ${version}`);
      core.info(`[dry-run] Would update changelog at: ${CHANGELOG_PATH}`);
      core.startGroup('[dry-run] Changelog preview');
      core.info(changelogContent);
      core.endGroup();
      core.info(`[dry-run] Would create release branch and PR for v${version}`);
      if (GIT_TAG) {
        core.info(`[dry-run] Would create and push tag for v${version}`);
      }
      return;
    }

    // Update changelog
    await changelogService.updateChangelog(changelogContent);

    // Git Commit & Tag
    const gitTag = GIT_TAG;
    await gitService.configureGitUser();
    const branch = await gitService.createReleaseBranch(version);
    if (branch) {
      core.info(`✅ Created branch: ${branch}`);
      const prUrl = await gitService.createPullRequest(branch, version);
      core.info(`✅ PR created: ${prUrl}`);
    }
    if (gitTag) {
      await gitService.createAndPushTag(version);
    }
  } catch (error: unknown) {
    handleError(error);
  }
}
function handleError(error: unknown) {
  if (error instanceof PlatformDetectionError) {
    core.setFailed(`Platform detection failed: ${error.message}`);
  } else if (error instanceof VersionBumpError) {
    core.setFailed(`Version bump failed: ${error.message}`);
  } else if (error instanceof FileNotFoundError) {
    core.setFailed(`File not found: ${error.message}`);
  } else if (error instanceof InvalidManifestError) {
    core.setFailed(`Invalid manifest: ${error.message}`);
  } else if (error instanceof Error) {
    core.setFailed(error.message);
  } else {
    core.setFailed(String(error));
  }
}

run();
