# Delivering the guide to Agentic Studio (and other targets)

What is documented, what is not, and the upload steps. Checked against the Sitecore docs on 2026-12-14; Agentic Studio rolls out in phases, so confirm on the tenant (step 0).

## What the platform offers

| Fact | Status |
|---|---|
| Custom skills: Settings › Skills › Create, by hand or "Upload MD" | documented |
| The skill editor has a required **Description** field: what the skill does and when to use it | documented (re-checked 2026-12-15) |
| A skill takes **reference Markdown files** (path, title, summary, content) and **source URLs**, added in the skill editor after creation | documented |
| Skills are used by Chat, standard agents and the workflow "Invoke agent" step | documented (the pages disagree on workflows) |
| A skill is used reliably only when the agent's Instructions name it | reported by earlier research, **not re-checked**: probe it (below) |
| Creating skills needs admin rights and a Builder licence (5 included) | documented, pages contradict each other on who may create vs share |
| Images inside a skill or reference | **not documented**: describe the look in words |
| A write API for skills, or skills inside configuration packages | **none found**: uploading is manual |
| Whether references load on demand, and size limits | **not documented**: the guide's index-then-reference shape depends on it, so probe it (below) before a full upload |
| Marketer MCP `get_component` returns ID, name and datasource options only | documented; this is the gap the guide fills |
| Design Studio component `description` and field `helperText` reaching agents (does `get_component` return the description?) | **not documented**: an open probe |
| Skill behaviour independent of the Preview `sitecore_context` tool | **not documented**: Sitecore's Claude-skill conversion recipe tells agents to read product data through that tool, so a skill may behave differently where it is off |

## Step 0: capability check on the tenant (10 minutes, UI)

Settings › Skills exists; Upload MD works; the editor offers reference files; who may create and share; Agentic Studio is available in Page builder. Record what is missing and re-scope.

## Step 0b: reference probe `[probe-gated]` (15 minutes)

Nothing below has been run on a tenant. Before uploading a whole guide, create the skill with its body and **two** references, attach it to an agent, and ask: "What does the reference for `<component>` say about the `<field>` field?" Then ask the same with the skill attached but not named in the agent's Instructions.

- The agent quotes the reference: references load on demand. Upload the rest.
- It answers from the body only, or guesses: use the **single-body fallback**. Fold the references into the body under one `## <Display Name>` heading per component (Sitecore's own recipe for converting a Claude skill folds reference material into one body), keep the index as a list of those headings, and cut each component to Summary, Use when, Do not use when, Fields and Gotchas so the body stays small. `check-guide.mjs` checks the folder form only: run it before folding.
- Record both answers in the guide's README: they are the evidence for this tenant.

## Upload

1. Settings › Skills › Create. Name: the guide's folder name (e.g. `<site>-components`). Description (required): the first paragraph of the guide body, which says what the skill does and when to use it.
2. Upload `SKILL.md` as the body (Upload MD) or paste it. No frontmatter.
3. Add each `references/*.md` as a reference file: path `references/<file>`, title = its H1, summary = its `Summary:` line, content = the file.
4. Do **not** upload `screens/`: reference files are Markdown.
5. On the agent that composes pages, attach the skill and add one line to its Instructions: "Before choosing any component, use the skill `<name>` and follow its procedure."
6. Visibility (private, selected users, public) is the customer's decision: agree it before sharing.

## Other targets from the same folder

- **Claude skill** (a coding or authoring agent in Claude Code): add frontmatter (`name`, `description` as what · when · not) and run `check-guide.mjs --target claude`.
- **Components map for people:** the references read as documentation; add the screenshots.
- **Chat attachment** (zero-build probe): attach `SKILL.md` and two references to one Page builder chat and ask it to compose a section. Cheapest way to see whether richer context changes the choice at all.
- **Native metadata write-back** (Design Studio `description`, field help text): helps human authors either way, but writes to a tenant. Treat it as a gated, non-production-first change, not part of this skill.

## Governance

- The guide describes the customer's design system and lives in their Agentic Studio org: decide who owns it (partner or customer design-system team) and when it is regenerated (each release that touches components).
- Promise only what was measured: the skill route is documented; "agents choose better components" holds only after the test protocol passes on that site.
