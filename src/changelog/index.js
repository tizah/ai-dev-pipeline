#!/usr/bin/env node

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { program } from 'commander';
import { askAI } from '../ai-client.js';

const SYSTEM_PROMPT = `You are a release notes writer. Generate a clean, user-facing changelog from the provided git commit history.

Rules:
- Group changes into: Features, Fixes, Improvements, Breaking Changes (only include sections that have entries)
- Use bullet points with concise descriptions
- Rewrite commit messages for clarity — users don't care about internal details
- Skip chore, ci, docs, and test commits unless they affect users
- Include commit hashes in parentheses for reference
- If a version/tag is provided, use it as the heading
- Output in Markdown format`;

function getCommitLog(since, format) {
  const fmt = format || '%h|%s|%an|%ad';
  try {
    return execSync(`git log ${since}..HEAD --pretty=format:"${fmt}" --date=short`, {
      encoding: 'utf-8',
    });
  } catch {
    return execSync(`git log -20 --pretty=format:"${fmt}" --date=short`, {
      encoding: 'utf-8',
    });
  }
}

function getDiffStats(since) {
  try {
    return execSync(`git diff --stat ${since}..HEAD`, { encoding: 'utf-8' });
  } catch {
    return '';
  }
}

function getLatestTag() {
  try {
    return execSync('git describe --tags --abbrev=0', { encoding: 'utf-8' }).trim();
  } catch {
    return null;
  }
}

program
  .name('ai-changelog')
  .description('AI-powered changelog and release notes generator')
  .option('-s, --since <ref>', 'Generate changelog since this ref (tag, commit, branch)')
  .option('-v, --version <version>', 'Version label for the changelog header')
  .option('-o, --output <file>', 'Write changelog to file')
  .option('--append', 'Append to existing CHANGELOG.md instead of overwriting')
  .option('--format <type>', 'Output format: changelog, release-notes, summary', 'changelog')
  .action(async (opts) => {
    try {
      const since = opts.since || getLatestTag() || 'HEAD~20';
      const commits = getCommitLog(since);
      const stats = getDiffStats(since);

      if (!commits.trim()) {
        console.log('No commits found in range.');
        process.exit(0);
      }

      const version = opts.version || `Unreleased (since ${since})`;

      let formatInstruction = '';
      if (opts.format === 'release-notes') {
        formatInstruction = 'Write this as GitHub release notes — include a summary paragraph at the top.';
      } else if (opts.format === 'summary') {
        formatInstruction = 'Write a brief 2-3 sentence summary of what changed. No bullet points.';
      }

      const prompt = `Generate a ${opts.format} for version "${version}" from these commits:\n\n${commits}\n\nDiff stats:\n${stats}\n\n${formatInstruction}`;

      console.log(`Generating ${opts.format} for ${version}...\n`);

      const changelog = await askAI(prompt, { system: SYSTEM_PROMPT });

      if (opts.output) {
        if (opts.append && existsSync(opts.output)) {
          const existing = readFileSync(opts.output, 'utf-8');
          writeFileSync(opts.output, `${changelog}\n\n---\n\n${existing}`);
          console.log(`Prepended to ${opts.output}`);
        } else {
          writeFileSync(opts.output, changelog);
          console.log(`Written to ${opts.output}`);
        }
      } else {
        console.log(changelog);
      }
    } catch (error) {
      console.error('Changelog generation failed:', error.message);
      process.exit(1);
    }
  });

program.parse();
