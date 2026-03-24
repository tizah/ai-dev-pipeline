#!/usr/bin/env node

import { execSync } from 'child_process';
import { program } from 'commander';
import { askAI } from '../ai-client.js';

const SYSTEM_PROMPT = `You are a senior code reviewer. Review the provided git diff and report:

1. **Bugs** — logic errors, off-by-one, null references, race conditions
2. **Security** — injection, XSS, hardcoded secrets, auth issues
3. **Code Style** — naming, complexity, duplication, missing error handling
4. **Performance** — unnecessary loops, missing indexes, memory leaks
5. **Suggestions** — concrete improvements with code examples

Rules:
- Be concise. Skip files that look fine.
- Group findings by severity: Critical > Warning > Info
- For each finding, include the file path and line range
- If the diff looks clean, say so briefly`;

function getDiff(base) {
  try {
    return execSync(`git diff ${base}...HEAD`, { encoding: 'utf-8', maxBuffer: 1024 * 1024 * 10 });
  } catch {
    return execSync(`git diff HEAD~1`, { encoding: 'utf-8', maxBuffer: 1024 * 1024 * 10 });
  }
}

function getStagedDiff() {
  return execSync('git diff --cached', { encoding: 'utf-8', maxBuffer: 1024 * 1024 * 10 });
}

async function reviewDiff(diff, context) {
  if (!diff.trim()) {
    console.log('No changes to review.');
    process.exit(0);
  }

  const prompt = `Review this diff:\n\n${context ? `Context: ${context}\n\n` : ''}\`\`\`diff\n${diff}\n\`\`\``;

  const review = await askAI(prompt, { system: SYSTEM_PROMPT, maxTokens: 4096 });
  return review;
}

program
  .name('ai-review')
  .description('AI-powered code review for git diffs')
  .option('-b, --base <branch>', 'Base branch to diff against', 'main')
  .option('-s, --staged', 'Review only staged changes')
  .option('-c, --context <text>', 'Additional context for the review')
  .option('-o, --output <file>', 'Write review to file instead of stdout')
  .action(async (opts) => {
    try {
      console.log('Analyzing changes...\n');

      const diff = opts.staged ? getStagedDiff() : getDiff(opts.base);
      const review = await reviewDiff(diff, opts.context);

      if (opts.output) {
        const { writeFileSync } = await import('fs');
        writeFileSync(opts.output, review);
        console.log(`Review written to ${opts.output}`);
      } else {
        console.log(review);
      }
    } catch (error) {
      console.error('Review failed:', error.message);
      process.exit(1);
    }
  });

program.parse();
