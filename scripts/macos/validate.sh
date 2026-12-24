#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source_root="$(cd "$script_dir/../.." && pwd)"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --source-root)
      source_root="$(cd "$2" && pwd)"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

SOURCE_ROOT="$source_root" node <<'NODE'
const fs = require('node:fs');
const path = require('node:path');

const sourceRoot = process.env.SOURCE_ROOT;
const manifest = JSON.parse(fs.readFileSync(path.join(sourceRoot, 'manifest.json'), 'utf8'));
const failures = [];
const allowedFrontmatterKeys = new Set(['name', 'description']);
const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const auxiliaryNames = new Set(['readme', 'readme.md', 'changelog', 'changelog.md', 'installation_guide', 'installation_guide.md']);

function hasMojibake(text) {
  for (const char of text) {
    const code = char.charCodeAt(0);
    if ([0x00e2, 0x00f0, 0x00c3, 0x00c2, 0xfffd].includes(code)) return true;
  }
  return false;
}

function lineCount(text) {
  if (text.length === 0) return 0;
  const lines = text.split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines.length;
}

function unquote(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return null;
  const fields = {};
  const keys = [];
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const parts = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!parts) {
      return { error: `Invalid frontmatter line: ${line}` };
    }
    keys.push(parts[1]);
    fields[parts[1]] = unquote(parts[2].trim());
  }
  return { fields, keys };
}

function isStructuredSkill(skillDir) {
  for (const entry of fs.readdirSync(skillDir, { withFileTypes: true })) {
    if (entry.name !== 'SKILL.md') return true;
  }
  return false;
}

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

if (Object.hasOwn(manifest, 'sourceRoot')) {
  failures.push('manifest.json must not contain machine-specific sourceRoot.');
}

for (const skill of manifest.managedSkills) {
  const targetPath = path.join(sourceRoot, 'skills', skill.source);
  const skillFile = path.join(targetPath, 'SKILL.md');
  const sourceLeaf = path.basename(skill.source);

  if (sourceLeaf !== skill.name) {
    failures.push(`Manifest source leaf '${sourceLeaf}' must match skill name '${skill.name}'.`);
  }

  if (!kebabCase.test(skill.name)) {
    failures.push(`Skill name must be kebab-case: ${skill.name}`);
  }

  if (!fs.existsSync(skillFile)) {
    failures.push(`Missing SKILL.md: ${skillFile}`);
    continue;
  }

  const skillText = fs.readFileSync(skillFile, 'utf8');
  if (hasMojibake(skillText)) {
    failures.push(`Potential mojibake in SKILL.md; check for corrupted UTF-8 marker characters: ${skillFile}`);
  }

  const parsed = parseFrontmatter(skillText);
  if (!parsed) {
    failures.push(`SKILL.md is missing YAML frontmatter: ${skillFile}`);
  } else if (parsed.error) {
    failures.push(`${parsed.error}: ${skillFile}`);
  } else {
    const extraKeys = parsed.keys.filter((key) => !allowedFrontmatterKeys.has(key));
    const missingKeys = [...allowedFrontmatterKeys].filter((key) => !parsed.keys.includes(key));
    if (missingKeys.length > 0) {
      failures.push(`SKILL.md frontmatter missing ${missingKeys.join(', ')}: ${skillFile}`);
    }
    if (extraKeys.length > 0) {
      failures.push(`SKILL.md frontmatter has unsupported keys (${extraKeys.join(', ')}): ${skillFile}`);
    }
    if (parsed.keys.length !== new Set(parsed.keys).size) {
      failures.push(`SKILL.md frontmatter has duplicate keys: ${skillFile}`);
    }
    const nameValue = parsed.fields.name ?? '';
    if (parsed.keys.includes('name') && !nameValue) {
      failures.push(`SKILL.md frontmatter name is empty: ${skillFile}`);
    } else if (nameValue && nameValue !== skill.name) {
      failures.push(`SKILL.md name does not match manifest name '${skill.name}': ${skillFile}`);
    }
    if (nameValue && !kebabCase.test(nameValue)) {
      failures.push(`SKILL.md name must be kebab-case: ${skillFile}`);
    }
    const description = parsed.fields.description ?? '';
    if (parsed.keys.includes('description') && !description) {
      failures.push(`SKILL.md frontmatter description is empty: ${skillFile}`);
    } else if (description && !description.startsWith('Use when')) {
      failures.push(`SKILL.md description must start with "Use when": ${skillFile}`);
    }
    if (description.length > 1024) {
      failures.push(`SKILL.md description exceeds 1024 characters: ${skillFile}`);
    }
  }

  const structured = isStructuredSkill(targetPath);
  const maxLines = structured ? 149 : 199;
  const lines = lineCount(skillText);
  if (lines > maxLines) {
    failures.push(
      `SKILL.md has ${lines} lines; ${structured ? 'structured' : 'simple'} skills must stay under ${maxLines + 1}: ${skillFile}`,
    );
  }

  for (const filePath of walkFiles(targetPath)) {
    const relative = path.relative(targetPath, filePath).split(path.sep).join('/');
    if (relative === 'templates' || relative.startsWith('templates/')) continue;
    if (auxiliaryNames.has(path.basename(filePath).toLowerCase())) {
      failures.push(`Auxiliary file is not allowed in a skill folder: ${filePath}`);
    }
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(failure);
  process.exit(1);
}

console.log(`Validated ${manifest.managedSkills.length} managed skills.`);
NODE
