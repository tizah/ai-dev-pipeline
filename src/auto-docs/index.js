#!/usr/bin/env node

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { execSync } from 'child_process';
import { basename, dirname, join, extname, relative } from 'path';
import { program } from 'commander';
import { glob } from 'glob';
import { askAI } from '../ai-client.js';

const SYSTEM_PROMPT = `You are a technical documentation writer. Generate clear, concise documentation for the provided source code.

Rules:
- Use Markdown format
- Include: module purpose, exported functions/classes with params and return types, usage examples
- Keep descriptions short — one line per function unless complex
- Do not include the source code itself, only documentation
- If JSDoc or docstrings already exist, improve and standardize them
- For Python, use Google-style docstrings. For JS/TS, use JSDoc format`;

const LANG_MAP = {
  '.js': 'javascript',
  '.ts': 'typescript',
  '.py': 'python',
  '.go': 'go',
  '.rs': 'rust',
  '.java': 'java',
  '.rb': 'ruby',
};

function getChangedFiles(since) {
  try {
    const output = execSync(`git diff --name-only ${since}`, { encoding: 'utf-8' });
    return output.trim().split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

function filterSourceFiles(files) {
  const exts = Object.keys(LANG_MAP);
  return files.filter(f => exts.includes(extname(f)));
}

async function generateDoc(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const ext = extname(filePath);
  const lang = LANG_MAP[ext] || 'text';

  const prompt = `Generate documentation for this ${lang} file (${basename(filePath)}):\n\n\`\`\`${lang}\n${content}\n\`\`\``;

  return askAI(prompt, { system: SYSTEM_PROMPT });
}

async function generateInlineDoc(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const ext = extname(filePath);
  const lang = LANG_MAP[ext] || 'text';

  const prompt = `Add inline documentation (JSDoc for JS/TS, docstrings for Python) to all exported functions/classes in this file. Return the complete file with docs added. Do not change any logic.\n\n\`\`\`${lang}\n${content}\n\`\`\``;

  const result = await askAI(prompt, { system: SYSTEM_PROMPT, maxTokens: 8192 });

  // Extract code block from response
  const codeMatch = result.match(/```[\w]*\n([\s\S]*?)```/);
  return codeMatch ? codeMatch[1] : result;
}

program
  .name('ai-docs')
  .description('AI-powered documentation generator')
  .option('-f, --file <path>', 'Generate docs for a specific file')
  .option('-d, --dir <path>', 'Generate docs for all source files in directory')
  .option('-g, --git-changes <ref>', 'Generate docs for files changed since ref', 'HEAD~1')
  .option('-i, --inline', 'Add inline docs (JSDoc/docstrings) to source files')
  .option('-o, --output-dir <path>', 'Output directory for generated docs', './docs/api')
  .action(async (opts) => {
    try {
      let files = [];

      if (opts.file) {
        files = [opts.file];
      } else if (opts.dir) {
        const pattern = `${opts.dir}/**/*.{js,ts,py,go,rs,java,rb}`;
        files = await glob(pattern, { ignore: ['**/node_modules/**', '**/dist/**'] });
      } else {
        files = filterSourceFiles(getChangedFiles(opts.gitChanges));
      }

      if (files.length === 0) {
        console.log('No source files to document.');
        process.exit(0);
      }

      console.log(`Documenting ${files.length} file(s)...\n`);

      for (const file of files) {
        if (!existsSync(file)) {
          console.log(`  Skipping ${file} (not found)`);
          continue;
        }

        console.log(`  Processing: ${file}`);

        if (opts.inline) {
          const documented = await generateInlineDoc(file);
          writeFileSync(file, documented);
          console.log(`    -> Updated inline docs`);
        } else {
          const doc = await generateDoc(file);
          const outDir = opts.outputDir;
          if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

          const docFile = join(outDir, `${basename(file, extname(file))}.md`);
          writeFileSync(docFile, `# ${basename(file)}\n\n${doc}\n`);
          console.log(`    -> ${docFile}`);
        }
      }

      console.log('\nDone.');
    } catch (error) {
      console.error('Documentation generation failed:', error.message);
      process.exit(1);
    }
  });

program.parse();
