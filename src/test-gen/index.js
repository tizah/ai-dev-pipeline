#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { execSync } from 'child_process';
import { basename, dirname, join, extname, relative } from 'path';
import { program } from 'commander';
import { glob } from 'glob';
import { askAI } from '../ai-client.js';

const SYSTEM_PROMPT = `You are an expert test engineer. Generate comprehensive tests for the provided source code.

Rules:
- Write tests using the specified framework (Jest for JS/TS, pytest for Python)
- Mock ALL external dependencies (APIs, databases, file system, network calls)
- Use ES Modules (import/export) for JavaScript
- Cover: happy path, edge cases, error handling
- Use descriptive test names that explain the expected behavior
- Group related tests in describe blocks
- Do not import or depend on real credentials or env vars
- Output ONLY the test file code, no explanations`;

const FRAMEWORK_MAP = {
  '.js': { framework: 'Jest', ext: '.test.js', lang: 'javascript' },
  '.ts': { framework: 'Jest', ext: '.test.ts', lang: 'typescript' },
  '.py': { framework: 'pytest', ext: '_test.py', lang: 'python' },
  '.go': { framework: 'testing', ext: '_test.go', lang: 'go' },
};

function detectTestDir() {
  for (const dir of ['tests', 'test', '__tests__', 'spec']) {
    if (existsSync(dir)) return dir;
  }
  return 'tests';
}

function getChangedFiles(since) {
  try {
    const output = execSync(`git diff --name-only ${since}`, { encoding: 'utf-8' });
    return output.trim().split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

function filterSourceFiles(files) {
  const exts = Object.keys(FRAMEWORK_MAP);
  return files.filter(f => {
    const ext = extname(f);
    return exts.includes(ext) && !f.includes('.test.') && !f.includes('_test.') && !f.includes('.spec.');
  });
}

async function generateTests(filePath, opts = {}) {
  const content = readFileSync(filePath, 'utf-8');
  const ext = extname(filePath);
  const config = FRAMEWORK_MAP[ext];

  if (!config) {
    console.log(`  Skipping ${filePath} (unsupported language)`);
    return null;
  }

  let existingTests = '';
  if (opts.existingTestPath && existsSync(opts.existingTestPath)) {
    existingTests = `\n\nExisting tests (update/extend these, don't duplicate):\n\`\`\`${config.lang}\n${readFileSync(opts.existingTestPath, 'utf-8')}\n\`\`\``;
  }

  const prompt = `Generate ${config.framework} tests for this ${config.lang} file (${basename(filePath)}):\n\n\`\`\`${config.lang}\n${content}\n\`\`\`${existingTests}`;

  const result = await askAI(prompt, { system: SYSTEM_PROMPT, maxTokens: 8192 });

  // Extract code block
  const codeMatch = result.match(/```[\w]*\n([\s\S]*?)```/);
  return codeMatch ? codeMatch[1] : result;
}

program
  .name('ai-testgen')
  .description('AI-powered test generation')
  .option('-f, --file <path>', 'Generate tests for a specific file')
  .option('-d, --dir <path>', 'Generate tests for all source files in directory')
  .option('-g, --git-changes <ref>', 'Generate tests for files changed since ref', 'HEAD~1')
  .option('-t, --test-dir <path>', 'Output directory for tests')
  .option('--update', 'Update existing tests instead of overwriting')
  .action(async (opts) => {
    try {
      let files = [];

      if (opts.file) {
        files = [opts.file];
      } else if (opts.dir) {
        const pattern = `${opts.dir}/**/*.{js,ts,py,go}`;
        const allFiles = await glob(pattern, { ignore: ['**/node_modules/**', '**/dist/**'] });
        files = filterSourceFiles(allFiles);
      } else {
        files = filterSourceFiles(getChangedFiles(opts.gitChanges));
      }

      if (files.length === 0) {
        console.log('No source files to generate tests for.');
        process.exit(0);
      }

      const testDir = opts.testDir || detectTestDir();
      if (!existsSync(testDir)) mkdirSync(testDir, { recursive: true });

      console.log(`Generating tests for ${files.length} file(s) -> ${testDir}/\n`);

      for (const file of files) {
        if (!existsSync(file)) {
          console.log(`  Skipping ${file} (not found)`);
          continue;
        }

        const ext = extname(file);
        const config = FRAMEWORK_MAP[ext];
        if (!config) continue;

        const testFileName = basename(file, ext) + config.ext;
        const testPath = join(testDir, testFileName);

        console.log(`  Processing: ${file}`);

        const testCode = await generateTests(file, {
          existingTestPath: opts.update ? testPath : null,
        });

        if (testCode) {
          writeFileSync(testPath, testCode);
          console.log(`    -> ${testPath}`);
        }
      }

      console.log('\nDone. Run your test suite to verify.');
    } catch (error) {
      console.error('Test generation failed:', error.message);
      process.exit(1);
    }
  });

program.parse();
