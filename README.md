# GitHub PR → Cursor Export

A userscript and Cursor command to export GitHub PR review comments directly to Cursor for AI-assisted code review.

## Features

- **Copy icon buttons** next to PR review comments and threads
- **Toast notifications** for user feedback
- **Terminal output** - clears terminal and displays formatted PR review content
- **Clipboard integration** - automatically copies content to clipboard
- **Single thread export** - click on a specific comment to export just that thread

## Installation

### 1. Install the userscript

Install the userscript `gh-pr-lazy-export.user.js` in Tampermonkey or Greasemonkey.

### 2. Install Cursor command and scripts

Run the installation script:

```bash
./install_pr_cursor.sh
```

This will:
- Copy `import-pr-review.json` to `~/.cursor/commands/`
- Copy `fetch_pr_review_gh.js` to `~/.cursor/scripts/`
- Make scripts executable

### 3. Authenticate GitHub CLI

Make sure you're logged in to GitHub CLI:

```bash
gh auth login
gh auth status
```

## Usage

1. Navigate to a GitHub PR page
2. Click the copy icon (📋) next to any review comment
3. A toast notification will appear: "Command copied! Paste in Cursor terminal"
4. Switch to Cursor and open terminal (⌘`)
5. Paste the command and press Enter
6. The terminal will clear and show the formatted PR review content
7. Content is automatically copied to clipboard
8. Paste into a new Cursor chat to get AI assistance

## Files

- `gh-pr-lazy-export.user.js` - Tampermonkey/Greasemonkey userscript that adds export buttons to GitHub PR pages
- `fetch_pr_review_gh.js` - Node.js script that fetches PR review data using GitHub CLI
- `import-pr-review.json` - Cursor command definition
- `install_pr_cursor.sh` - Installation script

## Requirements

- Node.js
- GitHub CLI (`gh`)
- Tampermonkey or Greasemonkey browser extension
- Cursor IDE

