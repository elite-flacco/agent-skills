# Personal Agent Skills

A collection of skills covering git/PR workflows, project bootstrapping, frontend/design, cloud deployment, integrations, and more, shared across Claude Code, Codex, Pi, and ZCode.

## Layout

- `skills/` contains categorized real skill folders. Each leaf folder should include a `SKILL.md`.
- `scripts/` contains PowerShell scripts for Windows; `scripts/macos/` contains bash equivalents for macOS and Linux.
  - `sync-manifest` regenerates `manifest.json` from `skills/**/SKILL.md`.
  - `link` creates discovery junctions/symlinks in `~/.claude/skills`, `~/.codex/skills`, `~/.pi/agent/skills`, and `~/.zcode/skills`, and removes stale links left behind by renamed or deleted skills (only links that point into this repo; anything else is left alone).
  - `check` verifies `manifest.json` and managed skill files.
  - `validate` checks managed skills for corrupted UTF-8, required frontmatter, description and line limits, and banned auxiliary files.
- `.githooks/pre-commit` detects the OS and delegates to the platform-specific scripts. It syncs generated metadata, validates, and stages `manifest.json`; run `link` manually when you want to refresh discovery links.
- `.github/workflows/ci.yml` runs shellcheck, `scripts/macos/check.sh`, and the Node tests on push and pull requests.
- `backups/` stores replaced discovery folders when a setup script needs to move an existing conflicting path out of the way.
- `manifest.json` lists the managed skills.

Sync only creates/updates a symlink per managed skill (named after `manifest.json`'s `name` field) inside each agent's skills folder — it never touches or replaces the folder as a whole. This is intentional: it lets `~/.claude/skills`, `~/.codex/skills`, `~/.pi/agent/skills`, and `~/.zcode/skills` also hold skills you download or install from elsewhere, alongside the ones managed by this repo.

Discovery folders remain flat. `manifest.json` maps each flat discovery name to a categorized source folder:

```json
{
  "name": "commit",
  "source": "git/commit"
}
```

This creates:

```text
~/.claude/skills/commit -> skills/git/commit
~/.codex/skills/commit  -> skills/git/commit
~/.pi/agent/skills/commit -> skills/git/commit
~/.zcode/skills/commit -> skills/git/commit
```

## Typical Workflow

Install the repository hook once:

```powershell
# Windows
powershell -ExecutionPolicy Bypass -File .\scripts\install-hooks.ps1
```

```bash
# macOS or Linux
./scripts/macos/install-hooks.sh
./scripts/macos/link.sh
```

After that, create and edit skills in the appropriate category under `skills/`. On commit, the hook stages skill-file changes, regenerates `manifest.json`, validates the repo, and stages the generated manifest update automatically. Run `link` manually to refresh skill discovery links.

For a manual check without committing, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check.ps1
```

On macOS or Linux:

```bash
./scripts/macos/check.sh
```

Commit changes from this repository.

## Validation

The pre-commit hook runs `validate` automatically. To check manually, run `scripts/validate.ps1` (Windows) or `scripts/macos/validate.sh` (macOS or Linux). Validation fails when:

- `SKILL.md` files contain common corrupted UTF-8 marker characters
- frontmatter is missing, uses keys other than `name` and `description`, or `name` is not kebab-case
- `description` does not start with `Use when` or exceeds 1024 characters
- a structured `SKILL.md` is 150 lines or longer, or a simple `SKILL.md` is 200 lines or longer
- a skill folder contains `README`, `CHANGELOG`, or `INSTALLATION_GUIDE` outside `templates/`
- `manifest.json` contains a machine-specific `sourceRoot`

Codex and Windows PowerShell can display or accidentally preserve UTF-8 mojibake when handling emoji, arrows, curly quotes, and dashes.
