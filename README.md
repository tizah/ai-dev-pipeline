# AI Dev Pipeline

Four AI-powered tools to augment your development workflow. Drop into any project or run as standalone CLI tools.

## Tools

| Tool | Command | What it does |
|------|---------|--------------|
| **PR Review Bot** | `npm run review` | Reviews git diffs for bugs, security issues, and code style |
| **Auto-Docs** | `npm run docs` | Generates/updates documentation from source code |
| **Test Generator** | `npm run testgen` | Creates unit tests with mocked dependencies |
| **Changelog** | `npm run changelog` | Generates release notes from git commit history |

## Quick Start

```bash
git clone https://github.com/your-username/ai-dev-pipeline.git
cd ai-dev-pipeline
npm run setup
```

Add your API key to `.env`:

```bash
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

## Usage

### PR Review

```bash
# Review changes vs main branch
npm run review

# Review staged changes only
npm run review -- --staged

# Review against a specific branch
npm run review -- --base develop

# Save review to file
npm run review -- --output review.md
```

### Auto-Documentation

```bash
# Document files changed in last commit
npm run docs

# Document a specific file
npm run docs -- --file src/handlers/auth.js

# Document entire directory
npm run docs -- --dir src/

# Add inline JSDoc/docstrings directly to source files
npm run docs -- --file src/utils.js --inline
```

### Test Generation

```bash
# Generate tests for files changed in last commit
npm run testgen

# Generate tests for a specific file
npm run testgen -- --file src/handlers/order.js

# Generate tests for entire directory
npm run testgen -- --dir src/handlers/

# Update existing tests (extends instead of overwrites)
npm run testgen -- --file src/auth.js --update
```

### Changelog Generator

```bash
# Generate changelog since last tag
npm run changelog

# Since a specific ref
npm run changelog -- --since v1.0.0

# With version label
npm run changelog -- --version "2.0.0" --output CHANGELOG.md

# Append to existing changelog
npm run changelog -- --version "2.0.0" --output CHANGELOG.md --append

# GitHub release notes format
npm run changelog -- --format release-notes

# Quick summary (2-3 sentences)
npm run changelog -- --format summary
```

## GitHub Actions

This project includes two ready-to-use GitHub Actions workflows:

### AI PR Review (automatic)

Triggers on every pull request. Add your `ANTHROPIC_API_KEY` as a repository secret.

```
.github/workflows/ai-pr-review.yml
```

### Auto-Docs (automatic)

Triggers when source files are pushed to `main`. Creates a PR with updated docs.

```
.github/workflows/ai-auto-docs.yml
```

## Git Hooks

Install a pre-push hook that runs AI review before pushing:

```bash
bash scripts/install-hooks.sh
```

## Using in Other Projects

Install globally:

```bash
cd ai-dev-pipeline
npm link
```

Then in any project:

```bash
ai-review --base main
ai-docs --file src/app.js
ai-testgen --file src/utils.js
ai-changelog --since v1.0.0
```

Or copy the `.github/workflows/` files into any repo and add the `ANTHROPIC_API_KEY` secret.

## Configuration

All config via environment variables (`.env` or export):

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | Yes | — | Claude API key |
| `AI_MODEL` | No | `claude-sonnet-4-6` | Model to use |
| `GITHUB_TOKEN` | For CI | — | GitHub token for PR comments |

## Project Structure

```
ai-dev-pipeline/
├── .github/workflows/
│   ├── ai-pr-review.yml      ← PR review action
│   └── ai-auto-docs.yml      ← Auto-docs action
├── src/
│   ├── ai-client.js           ← Shared Claude API client
│   ├── pr-review/index.js     ← PR review CLI
│   ├── auto-docs/index.js     ← Documentation generator CLI
│   ├── test-gen/index.js      ← Test generator CLI
│   └── changelog/index.js     ← Changelog generator CLI
├── scripts/
│   ├── setup.js               ← First-time setup
│   └── install-hooks.sh       ← Git hooks installer
├── .env.example
├── package.json
└── README.md
```

## License

MIT
