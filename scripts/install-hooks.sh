#!/bin/bash
# Install git hooks for ai-dev-pipeline
# Run this in any repo where you want to use the tools

HOOK_DIR="$(git rev-parse --git-dir)/hooks"

# Pre-push hook: run AI review before pushing
cat > "$HOOK_DIR/pre-push" << 'HOOK'
#!/bin/bash
echo "Running AI code review before push..."
npx ai-review --base origin/main 2>/dev/null || echo "AI review skipped (not installed or no API key)"
HOOK

chmod +x "$HOOK_DIR/pre-push"

echo "Git hooks installed:"
echo "  pre-push → AI code review"
echo ""
echo "To remove: delete $HOOK_DIR/pre-push"
