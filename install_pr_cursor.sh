#!/usr/bin/env bash
# install_pr_cursor.sh
set -euo pipefail

SRC_DIR="${1:-$PWD}"
CMD_JSON="$SRC_DIR/import-pr-review.json"
NODE_SCRIPT="$SRC_DIR/fetch_pr_review_gh.js"

# Destinations
CURSOR_DIR="$HOME/.cursor"
CMD_DIR="$CURSOR_DIR/commands"
SCRIPT_DIR="$CURSOR_DIR/scripts"
OUT_CMD="$CMD_DIR/import-pr-review.json"
OUT_SCRIPT="$SCRIPT_DIR/fetch_pr_review_gh.js"

# Checks
[[ -f "$CMD_JSON" ]] || { echo "Missing $CMD_JSON"; exit 1; }
[[ -f "$NODE_SCRIPT" ]] || { echo "Missing $NODE_SCRIPT"; exit 1; }

mkdir -p "$CMD_DIR" "$SCRIPT_DIR"

# Copy
cp -f "$CMD_JSON"   "$OUT_CMD"
cp -f "$NODE_SCRIPT" "$OUT_SCRIPT"
chmod +x "$OUT_SCRIPT"

# Quick sanity messages
echo "Installed command JSON → $OUT_CMD"
echo "Installed Node script  → $OUT_SCRIPT"

# Optional: verify gh is available and logged in
if command -v gh >/dev/null 2>&1; then
  echo "gh found: $(command -v gh)"
  gh auth status || true
else
  echo "Warning: gh CLI not found. Install via: brew install gh"
fi

echo "Done. In Cursor, run the command: import-pr-review"
