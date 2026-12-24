# Authoring Rules

Mechanical checks for frontmatter keys, `Use when` descriptions, the 1024-character description limit, SKILL.md line limits, and banned auxiliary files run in `scripts/macos/validate.sh`, `scripts/validate.ps1`, and CI. Keep following the rules below when writing; validation does not judge trigger quality, third-person wording, or whether a description summarizes the workflow.

## Frontmatter

Every SKILL.md requires YAML frontmatter with exactly two fields:

```yaml
---
name: skill-name-kebab-case
description: Use when [specific triggering conditions and symptoms]
---
```

- **name:** kebab-case, verb-first when possible (e.g., `create-reports` not `report-creation`)
- **description:** Max 1024 chars. Starts with "Use when..." Describes ONLY triggering conditions.
  - NEVER summarize the skill's workflow or process in the description
  - Why: Claude may follow the description shortcut instead of reading the full skill body
  - Include concrete triggers, symptoms, situations
  - Write in third person

### Description Examples

```yaml
# BAD: Summarizes workflow
description: Create skills by interviewing the user, deciding complexity, and scaffolding files

# BAD: Too vague
description: For making skills

# GOOD: Triggering conditions only
description: Use when creating a new skill, updating an existing skill, or restructuring a skill's format
```

## Progressive Disclosure

Three loading levels — respect them:

1. **Metadata** (name + description) — always in context. ~100 words max.
2. **SKILL.md body** — loaded when skill triggers. Target: <150 lines (structured) or <200 lines (simple). Reference files can be longer.
3. **Bundled resources** — loaded as needed. Unlimited size.

Keep SKILL.md lean by pointing to reference files instead of inlining heavy content.

## Writing Style

- Start with the instruction or essential fact; omit introductory framing.
- Start direct actions with a verb ("Run the script"). Use declarative sentences for facts, conditions, and constraints; do not force every sentence into an imperative.
- Remove internal reasoning, process narration, and explanations that do not change an agent's decision or action. Keep the rationale needed to apply a rule correctly.
- Encode deterministic steps and repeatable workflows in executable code or scripts where practical. Use prose to state when to run them, required inputs, expected outputs, and exceptions.
- Prefer concise examples over verbose explanations
- One excellent example beats many mediocre ones
- Challenge each paragraph: "Does Claude really need this? Does it justify its token cost?"

## Markdown Structure

Apply these rules to `SKILL.md` and every supporting Markdown file, including `instructions/` and `references/`:

- Use descriptive headings to group related guidance. Make each section easy to find and scan.
- Keep paragraphs short and focused on one idea. Break up long paragraphs or walls of text with headings, bullets, or numbered steps.
- Use numbered lists for ordered workflows and bullets for independent rules. Use tables when comparing options or mapping inputs to actions.
- Keep related details together; split a file by topic when its sections become hard to navigate.

## Token Efficiency

- Split content >100 lines into reference files
- Use cross-references to other skills instead of duplicating
- Compress examples — minimal viable context
- No auxiliary files (README, CHANGELOG, INSTALLATION_GUIDE, etc.)

## Keyword Coverage (CSO)

Include words Claude would search for:
- Error messages and symptoms the skill addresses
- Synonyms for key concepts
- Tool names, library names, file types
- Action verbs matching user requests

## File References in Structured Skills

When SKILL.md points to other files, be explicit about WHEN to read them:

```markdown
## When to Read What
- **Always read:** instructions/ files (core rules)
- **Read when drafting:** examples/, templates/
- **Read on demand:** references/ (for specific lookups)
- **Execute, don't read:** scripts/ (run directly)
```

Keep references one level deep from SKILL.md. No nested reference chains.
