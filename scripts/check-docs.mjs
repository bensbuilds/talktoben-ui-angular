// Fail when an app module, or one of its exports, has no comment.
// A comment above @Component counts for the class it decorates.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const appDir = join(repo, 'src', 'app');
const problems = [];

for (const path of sourceFiles(appDir)) {
  checkFile(path);
}

if (problems.length > 0) {
  for (const problem of problems) {
    console.log(problem);
  }
  process.exit(1);
}

function sourceFiles(dir) {
  const found = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      found.push(...sourceFiles(path));
      continue;
    }
    if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) {
      found.push(path);
    }
  }
  return found;
}

function checkFile(path) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  const display = relative(repo, path).replaceAll('\\', '/');
  const first = lines.find((line) => line.trim() !== '');
  if (!first || !isComment(first.trim())) {
    problems.push(`${display}:1: missing file comment`);
  }
  lines.forEach((line, index) => {
    if (!line.startsWith('export ')) {
      return;
    }
    if (!hasCommentAbove(lines, index)) {
      problems.push(`${display}:${index + 1}: ${exportName(line)}`);
    }
  });
}

function hasCommentAbove(lines, index) {
  let cursor = previousCodeLine(lines, index - 1);
  while (cursor >= 0 && isDecorator(lines, cursor)) {
    cursor = previousCodeLine(lines, decoratorStart(lines, cursor) - 1);
  }
  return cursor >= 0 && isComment(lines[cursor].trim());
}

function decoratorStart(lines, index) {
  let cursor = index;
  while (cursor >= 0 && !lines[cursor].trim().startsWith('@')) {
    cursor -= 1;
  }
  return cursor;
}

function isDecorator(lines, index) {
  const line = lines[index].trim();
  return line.startsWith('@') || line === ')' || line === '})' || line === '});';
}

function previousCodeLine(lines, index) {
  let cursor = index;
  while (cursor >= 0 && lines[cursor].trim() === '') {
    cursor -= 1;
  }
  return cursor;
}

function isComment(line) {
  return (
    line.startsWith('//') || line.startsWith('/*') || line.startsWith('*') || line.endsWith('*/')
  );
}

function exportName(line) {
  const named = line.match(
    /^export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var|type|interface|enum)\s+([A-Za-z0-9_]+)/,
  );
  if (named) {
    return named[1];
  }
  return 'export';
}
