#!/usr/bin/env bash
set -euo pipefail

# ===========================================
# LinkedIn AI Agent — Auto Deploy Script
# ===========================================
# Usage: ./deploy.sh [commit message]
# If no message provided, auto-generates one.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== LinkedIn AI Agent — Deploy ==="
echo ""

# Step 1: Run tests
echo "[1/5] Running tests..."
if node src/test.js 2>&1 | tail -20; then
    echo "  ✓ Tests passed"
else
    echo "  ✗ Tests failed. Aborting deploy."
    exit 1
fi
echo ""

# Step 2: Check git status
echo "[2/5] Checking git status..."
if ! git rev-parse --git-dir > /dev/null 2>&1; then
    echo "  ✗ Not a git repository. Run: git init && git remote add origin <your-repo-url>"
    exit 1
fi

# Step 3: Stage changes
echo "[3/5] Staging changes..."
git add -A
CHANGES=$(git diff --cached --stat)
if [ -z "$CHANGES" ]; then
    echo "  → No changes to deploy."
    exit 0
fi
echo "$CHANGES"
echo ""

# Step 4: Commit
echo "[4/5] Committing..."
if [ -n "${1:-}" ]; then
    MSG="Claude: $1"
else
    # Auto-generate commit message from changed files
    CHANGED_FILES=$(git diff --cached --name-only | head -5 | tr '\n' ', ' | sed 's/,$//')
    MSG="Claude: updated ${CHANGED_FILES}"
fi
git commit -m "$MSG"
echo "  ✓ Committed: $MSG"
echo ""

# Step 5: Push
echo "[5/5] Pushing to remote..."
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if git remote get-url origin > /dev/null 2>&1; then
    git push origin "$BRANCH"
    echo "  ✓ Pushed to origin/$BRANCH"
    echo ""
    echo "=== Deploy complete ==="
    echo "Render will auto-deploy from the push."
else
    echo "  ✗ No remote 'origin' configured."
    echo "  → Run: git remote add origin https://github.com/YOUR_USER/linkedin-ai-agent.git"
    exit 1
fi
