#!/usr/bin/env node
/**
 * Usage from Cursor command:
 *   node ~/.cursor/scripts/fetch_pr_review_gh.js "mode=pr;repo=owner/name;pr=123;url=https://github.com/..."
 *   node ~/.cursor/scripts/fetch_pr_review_gh.js "mode=thread;repo=owner/name;pr=123;thread_id=456"
 *
 * Requires GitHub CLI (`gh`) logged in:
 *   gh auth status
 *   gh auth login
 */

import { execSync } from 'node:child_process';

const argsStr = process.argv[2] || "";
const argMap = Object.fromEntries(
  argsStr.split(";").map(kv => kv.split("=").map(decodeURIComponent))
);

const { mode = "pr", repo = "", pr = "", thread_id = "", url = "" } = argMap;
if (!repo || !pr) {
  console.error("repo and pr are required");
  process.exit(1);
}

const [owner, name] = repo.split("/");
const prNum = Number(pr);

function run(cmd) {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    const errorMsg = e.stderr?.toString() || e.message || 'Unknown error';
    throw new Error(`Command failed: ${cmd}\n${errorMsg}`);
  }
}

function fence(s) {
  return ["```", s, "```"].join("\n");
}

function hunkSnippetFromPatch(patch, line, radius = 6) {
  if (!patch) return "";
  const lines = patch.split("\n");
  const out = [];
  let current = 0;
  for (const L of lines) {
    const m = L.match(/^@@ .* \+(\d+)(?:,(\d+))?/);
    if (m) {
      current = Number(m[1]);
      continue;
    }
    const isAdd = L.startsWith("+");
    const isDel = L.startsWith("-");
    const isCtx = !isAdd && !isDel && !L.startsWith("@@");
    const prefix = isAdd ? "+" : isDel ? "-" : " ";
    const text = L.replace(/^[+\- ]/, "");

    if (isAdd || isCtx) {
      out.push({ n: current, text, prefix });
      if (!isDel) current++;
    } else {
      out.push({ n: current, text, prefix });
    }
  }

  const idx = out.findIndex(o => o.n === Number(line));
  const start = Math.max(0, idx - radius);
  const end = idx === -1 ? radius * 2 : idx + radius;
  return out
    .slice(start, end)
    .map(o => `${o.prefix} ${String(o.n).padStart(4)}  ${o.text}`)
    .join("\n");
}

async function main() {
  const blocks = [];

  // Review comments (inline code comments)
  let reviewComments = [];
  try {
    if (mode === "thread" && thread_id) {
      // Fetch specific comment
      const json = run(`gh api repos/${owner}/${name}/pulls/comments/${thread_id}`);
      reviewComments = [JSON.parse(json)];
    } else if (mode === "thread") {
      // Thread mode but no thread_id - don't fetch anything, return empty
      reviewComments = [];
    } else {
      // PR mode - fetch all comments
      const json = run(`gh api repos/${owner}/${name}/pulls/${prNum}/comments`);
      reviewComments = JSON.parse(json);
    }
  } catch (e) {
    // Silently fail - user will see empty output
  }

  // issue comments (general PR conversation)
  let issueComments = [];
  if (mode === "pr") {
    try {
      const json = run(`gh api repos/${owner}/${name}/issues/${prNum}/comments`);
      issueComments = JSON.parse(json);
    } catch (e) {
      // Silently fail
    }
  }

  // changed files & patches (only fetch if we have comments to show snippets for)
  let files = [];
  if (reviewComments.length > 0 || issueComments.length > 0) {
    try {
      const json = run(`gh api repos/${owner}/${name}/pulls/${prNum}/files`);
      files = JSON.parse(json);
    } catch (e) {
      // Silently fail
    }
  }
  const fileMap = new Map(files.map(f => [f.filename, f]));

  if (reviewComments.length) {
    // Group review comments by path and line for better organization
    const commentsByLocation = new Map();
    
    for (const comment of reviewComments) {
      const path = comment.path || "(unknown file)";
      const line = comment.line || comment.original_line || "";
      const key = `${path}:${line}`;
      
      if (!commentsByLocation.has(key)) {
        commentsByLocation.set(key, []);
      }
      commentsByLocation.get(key).push(comment);
    }
    
    for (const [key, comments] of commentsByLocation) {
      const [path, lineStr] = key.split(':');
      const targetLine = lineStr || "";
      let snippet = "";

      if (path && targetLine && fileMap.has(path)) {
        snippet = hunkSnippetFromPatch(fileMap.get(path).patch, parseInt(targetLine) || 0);
      }

      const commentText = comments
        .map(c => `@${c.user?.login || "unknown"}: ${c.body || ""}`)
        .join("\n\n");

      blocks.push(
        [
          `File: ${path}${targetLine ? `:${targetLine}` : ''}`,
          snippet ? `\n${fence(snippet)}` : null,
          commentText,
        ]
          .filter(Boolean)
          .join("\n\n"),
      );
    }
  }

  if (mode === "pr" && issueComments.length) {
    const general = issueComments
      .map(c =>
        [
          `@${c.user?.login || "unknown"}:`,
          c.body || "",
        ].join("\n"),
      )
      .join("\n\n");

    blocks.unshift(general);
  }

  if (blocks.length === 0) {
    process.exit(1);
  }

  const out = blocks.join("\n\n---\n\n");
  
  // Add context header
  const header = "I received the following PR review comment and would like to address it:\n";
  const finalOutput = header + out;
  
  // Clear terminal first (ANSI escape codes - works even when stdout is captured)
  process.stdout.write('\x1b[2J\x1b[H');
  
  // Output content to stdout
  console.log(finalOutput);
  
  // Copy to clipboard (macOS)
  if (process.platform === 'darwin' && finalOutput.length > 0) {
    try {
      execSync(`printf %s "${finalOutput.replace(/"/g, '\\"')}" | pbcopy`, { stdio: 'ignore' });
    } catch (e) {
      // Ignore clipboard errors
    }
  }
}

main().catch(e => {
  console.error("Fatal:", e?.message || e);
  process.exit(1);
});

