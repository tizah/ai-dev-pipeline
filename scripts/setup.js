#!/usr/bin/env node

import { existsSync, copyFileSync, chmodSync } from 'fs';
import { execSync } from 'child_process';

console.log('Setting up ai-dev-pipeline...\n');

// 1. Check for .env
if (!existsSync('.env')) {
  if (existsSync('.env.example')) {
    copyFileSync('.env.example', '.env');
    console.log('  Created .env from .env.example — fill in your API keys');
  }
} else {
  console.log('  .env already exists');
}

// 2. Make CLI tools executable
const bins = [
  'src/pr-review/index.js',
  'src/auto-docs/index.js',
  'src/test-gen/index.js',
  'src/changelog/index.js',
];

for (const bin of bins) {
  if (existsSync(bin)) {
    chmodSync(bin, '755');
  }
}
console.log('  Made CLI tools executable');

// 3. Install dependencies
console.log('  Installing dependencies...');
execSync('npm install', { stdio: 'inherit' });

console.log('\nSetup complete! Available commands:');
console.log('  npm run review     — AI code review on current changes');
console.log('  npm run docs       — Generate documentation');
console.log('  npm run testgen    — Generate tests');
console.log('  npm run changelog  — Generate changelog');
console.log('\nDon\'t forget to add your ANTHROPIC_API_KEY to .env');
