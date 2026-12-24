---
name: code-mereology
description: >-
  Use for feature development that starts from design — creating or revising a
  design document, splitting a feature into modules, defining SBE, driving code
  through TDD, measuring a finished feature's performance, or capturing and
  reviewing deferred work in sd-*-plan.md. Also load before modifying existing
  code in a repository under development, so the change is checked against the
  design document that covers it. Routes design work to the applicable phase
  reference and provides separate rules for maintenance and deferred plans.
---

# Code Mereology

Design documents define module boundaries and behavior; implementation detail lives in code alone. A confirmed design document becomes concrete SBE examples, those examples are written as failing tests, and those tests drive the code. The tests are the only home of the specification — it MUST NOT be duplicated into a document, where it would restate the tests and then drift from them.

## Phase Routing

- A request only to capture or review deferred plans does not enter a phase. Follow [Deferred Change Plans](#deferred-change-plans) and MUST NOT load a phase reference.
- When the user chooses to execute a deferred-change entry, treat only that entry as the feature request and enter the first phase below that applies. The entry MUST NOT bypass a design or test confirmation gate. When the entry affects several leaves, apply the conditions below to the leaf selected under [Cross-Phase Rules](#cross-phase-rules), one leaf at a time: to its part of the design change and to its own failing tests.
    - Phase 1 while the design change the entry describes is unconfirmed. A confirmation of the companion design document given before that change does not count.
    - Phase 2 while that design is confirmed and its failing tests are not.
    - Phase 3 once both are confirmed.
- [Phase 1 — Modular Design](references/phase1-design.md): load when the task creates or revises a design document, or splits a feature into modules. A factual correction made under [Code Changed Outside A Phase](#code-changed-outside-a-phase) is not such a revision.
- [Phase 2 — SBE As Failing Tests](references/phase2-sbe.md): load when a confirmed leaf design document exists and either of these conditions applies.
    - The task defines concrete input/output examples, finds edge cases, or writes those examples as failing tests.
    - The task implements that design and no confirmed set of failing tests exists yet.
- [Phase 3 — Implementation](references/phase3-tdd.md): load when a confirmed set of failing tests exists and the task implements against it.
- [Phase 4 — Performance Verification](references/phase4-benchmark.md): load when a feature is already implemented and the task measures throughput, latency, or resource cost.
- For maintenance that preserves module boundaries and observable behavior, e.g. a local variable rename, follow [Code Changed Outside A Phase](#code-changed-outside-a-phase). MUST NOT load a phase reference.
- For a remaining feature or module change, load [Phase 1 — Modular Design](references/phase1-design.md) to check or establish its design.
- Each of the four phases is independently loadable. MUST load only the phase the current task needs.
- For any other request, MUST match the phase rules, the maintenance rule, and the fallback in order. These and the two deferred-plan rules above are the only rules for choosing a phase reference. Each reference states its outputs and any prerequisites to verify on a cold load.

## Document Model

- Documents describe the system in two layers: `bd` documents of the topic layer describe the assembled whole, and `sd` documents of the module layer describe the components it is assembled from.
- A `bd` document leads the reader from a topic down to the `sd` documents that describe features, and this builds the context of the whole system.
- Other sections and the references call a `bd` an assembly document, and an `sd` a design document.
- Every document carries one role, decided by what its `parts` hold, and the second segment of its file name states that role. A change of role renames the file. See [Role Change](references/phase1-design.md#role-change).
- Each graph node MUST have at most one direct `parts` parent. Count distinct sources by normalized, exact-case target path, including `(planned)` targets. A top-level `bd` may have no parent. A tree can own a leaf directly.
- Declare relations only at the source. Headers, prose and diagrams describe the document's own parts, required capabilities and contract. MUST NOT record who owns or depends on it. Tools derive incoming relations from other documents' declarations.
- Both `bd` and `sd` start with a header in a fixed format. See [Content Rules](#content-rules). For what the `parts` and `depends` of the header may hold, see [Document Attributes](#document-attributes).
- Each ordinary `sd` MUST have exactly one direct `parts` parent and be reachable from a `bd` through `parts`. Companion plan and performance files are outside the graph. A partial leaf may have zero or one parent and MUST have an incoming `parts` or `depends` from another document. Planned edges do not establish reachability.
- MUST NOT form a cycle along `parts` or along `depends`.
- A scope is the repository root, or the root directory of a unit that is built or published on its own, e.g. a package, a plugin, or a git submodule. A source directory that a build or sync step turns into such a root is also a scope root. A submodule in this skill means any scope other than the repository root.

### Topic Layer `bd` Documents

- File name: `bd-<role>-<topic>.md`. (bd = Business Design) A topic name MAY end in `-plan` or `-perf`.
- Purpose: describe by topic what the system delivers and how the pieces combine to deliver it. A topic can be a business requirement, an architectural account, or an end-to-end data flow. Its Mermaid diagram MUST show structural roles and the rules governing their relationships.
- Location: always the `docs/` at a scope root, e.g. the repository root, or a submodule root in a monorepo.
    - A `forest` directly in `docs/` MAY group its child `bd` in a sibling folder named after its file without `.md`. For example, the children of `docs/bd-forest-web.md` can go into `docs/bd-forest-web/`.
    - The forest folder MUST contain only regular `bd` files linked directly by that forest's `parts`. It MUST NOT contain subdirectories, including empty or excluded directories.
    - A forest inside another forest's folder has no folder of its own. Its children in the same scope stay directly in `docs/`.
    - A `tree` that no `forest` links to stays directly in `docs/`.
    - The script applies these folder rules to the direct entries of every folder named `bd-forest-<topic>` that the scan reaches below a directory named `docs`, at any depth and in any scope. MUST NOT give that name to a folder that is not a forest folder.
- Roles:
    - `forest`: assembles other `bd` and describes what holds between them. Every `sd` it owns transitively MUST be reachable from a tree below it through `parts`. It serves two cases:
        - In one `docs/`, it links to the child `bd` that group its modules, e.g. one per layer.
        - At the repository root, a cross-submodule topic links to the submodule `bd` it assembles and reaches their modules through them.
    - `tree`: assembles the `sd` of one topic, or delivers a topic's outcome solely through other topics.
- Content limits: MUST NOT sink into behavior an `sd` below it already owns.

### Module Layer `sd` Documents

- File name: `sd-<role>-<feature>[-<suffix>].md`. `<feature>` MUST NOT be `plan` or `perf` or end in `-plan` or `-perf`. These names are reserved for companion records. (sd = System Design)
- Purpose: gather a feature into a module, define a clear module boundary, and state which other modules it depends on.
- Location: the folder that holds the corresponding code. MUST NOT be put under `docs/`.
- Roles:
    - `bough`: describes an abstract concept and how its sub-modules compose into it. It has no concrete behavior of its own.
    - `leaf`: describes one module's own behavior and links to the target code in the body; those code links stay outside the document graph. Only a leaf is a valid input of Phase 2.
    - Partial leaf: partial is a property of a leaf, not another role, and the file name stays `sd-leaf-`. See [Partial Leaf](references/phase1-design.md#partial-leaf).
        - A module that is already implemented and has no `sd` MAY enter as a partial leaf when something new depends on it. It describes only the capabilities needed so far.
        - It MUST carry the `code-mereology-partial` marker listing covered capabilities. Phase 2 MUST NOT use it for an excluded capability.
- Suffixes:
    - `plan`: a temporary deferred-change plan beside the existing `sd`. It describes work expected to happen later and is not a specification or a graph node. See [Deferred Change Plans](#deferred-change-plans).
    - `perf`: the performance record Phase 4 writes beside the code it measured. It records what was measured once, not how the system is put together, so it is not part of the document graph and no phase walks into it.

### Content Rules

```text
# Topic

- `parts`:
    - [Module](../module/sd-leaf-module.md): Summarize what this document supplies to make up what the current document delivers
- `depends`:
    - [Other topic](bd-tree-other.md): Summarize the capability or outcome the current document needs from this document
- `tags`: `frontend`, `backend`
```

- Start with a `# ` heading, optionally after frontmatter and blank lines. Before the first `## ` heading or end of file, include only blank lines, an optional partial marker immediately beneath H1, and the header. The header MUST contain `parts`, `depends`, and `tags` exactly once in that order. Leave unused values empty.
- Each `parts` or `depends` item MUST contain one Markdown inline link and a one-line reason after `: `, without tabs. Describe the target's role for `parts` or the capability or outcome needed for `depends`. For a missing planned document, put the `(planned)` marker that [Cross-Phase Rules](#cross-phase-rules) define between the link and the colon.
- A relation link MUST be in canonical form: an inline link on one line with no title, whose non-empty label holds no square bracket, asterisk, or vertical bar, uses no underscore emphasis, and neither starts nor ends with whitespace, and whose destination holds no whitespace or parenthesis.
- Link labels MUST be unique within the header. Declare each source/kind/target relationship once. Use exact-case, forward-slash document paths relative to the source. The script reads the destination literally, so MUST NOT wrap it in angle brackets or percent-encode it. A path that holds whitespace or a parenthesis therefore cannot be written as a destination; when a relation needs such a path, MUST stop and report it to the user. Targets MUST stay within the scan. MUST NOT use absolute paths, query strings, or fragments.
- Links to another design or assembly document in the repository MUST use its file path in the header. MUST NOT link to that file or one of its fragments from the body. The script finds only inline links there, so a reference-style link to such a document MUST be caught by review. In the body, mention the document as `*label*` using the exact link label. A document absent from the header MUST be named in plain text, because the script rejects body italics that match no header label; MUST NOT add a relation only to permit a mention. Reserve italics for these mentions and use bold for other emphasis. MUST NOT use underscore emphasis or combine a label with bold. Where a label starts or ends with punctuation, the `*` on that side MUST have whitespace, punctuation, or a line boundary outside it. Otherwise Markdown does not render the mention as italics, and the script does not check it. Code links, local headings, external links, and links to `sd-*-plan.md` or `sd-*-perf.md` companion files MAY stay in the body.
- Write each locally applicable tag once on the `tags` line as comma-separated inline code. Effective tags combine local declarations with those on the unique `parts` ancestor chain. A locally declared tag is reported once as declared even when inherited. `depends` and planned edges do not transmit tags.
- Store repository-wide code-mereology settings in `docs/code-mereology.json` at the repository root, including in a monorepo. The optional `tags` object maps names to descriptions. Names use one to three lowercase alphanumeric segments joined by hyphens. Every declared tag MUST be in the table, and each listed tag MUST be declared by at least one scanned document. The optional `exclude` array lists directories relative to the root, using exact case and forward slashes. A listed directory may be missing, e.g. a build output that appears only after a build; a listed path that exists MUST be a directory. The script skips each directory and its subtree. An absent config supplies an empty table and exclusion list.
- Use only `tags` and `exclude` as configuration keys. An exclusion MUST NOT contain `..` or traverse a directory link. The scan also skips version-control directories, `.worktree`, and directory links.

### Document Attributes

- A component below means a `bd` or an `sd`, as the `parts` and `depends` rules of each document decide.
- `parts` states which other components are assembled into what the document delivers. For example, a trading system needs at least an account system and an amount system to be assembled.
- `depends` states which other components' capabilities the document needs to deliver its content. For example, an amount system depends on the update capability of a database system.
- Rules for the `parts` and `depends` of each document:
    - `bd-forest`: both `parts` and `depends` hold `bd` documents only, forming the widest view of the whole system. `parts` MUST NOT be empty.
    - `bd-tree`:
        - `parts` holds `sd` documents only, to state which modules are assembled into what the topic delivers. It MUST stay empty when the topic delivers its outcome solely through other topics, and `depends` MUST then state those outcomes.
        - `depends` holds `bd` documents only, to state the outcome the topic needs from another topic.
    - `sd-bough`: both `parts` and `depends` hold `sd` documents only, to state that the module is completed by composing, or depending on, several modules of higher cohesion.
        - `parts` MUST list every sub-module that makes up the concept, and MUST NOT be empty.
        - `depends` holds the modules the concept needs that are not part of it, either `sd-bough` or `sd-leaf`. A child leaf still declares the capabilities it needs itself, and the `depends` of the `sd-bough` does not replace them.
    - `sd-leaf`:
        - `parts` MUST stay empty, because a leaf is a final feature node that delivers one complete feature; it cannot be composed of further components if the module is to keep high cohesion. It may still be promoted to an `sd-bough` as the system evolves (see [Role Change](references/phase1-design.md#role-change)).
        - `depends` MUST declare every leaf whose capability the leaf needs, and holds `sd-leaf` documents only, because delivering the feature may need the feature of another module's node, e.g. a service that needs the capability of a dao module.
    - A partial leaf can receive dependencies, and MUST keep its own `parts` and `depends` empty.
- When a `forest` divides its modules into groups, the use between groups is declared in the `depends` between its child `bd`: where code of group A uses code of group B, the `bd` of group A declares `depends` on the `bd` of group B and states what it needs from group B.
- MUST NOT join a document by `depends` with a document above or below it along `parts`.
- When the documents in `parts` or `depends` cross scopes (submodules), the rules above still apply, with these limits:
    - Only a forest at the repository root may cross scopes with `parts`: it links to the submodule `bd` it directly owns and reaches their modules through them. The `parts` of every other document MUST stay within its own scope.
    - `depends` between `sd` documents may cross scopes.
    - Root `bd` may depend on other root `bd` and on submodule `bd`. Submodule `bd` may depend on `bd` in the same or another submodule. A submodule `bd` MUST NOT depend on a root `bd`.
- `parts` MUST identify the concrete nodes one level below in the document graph. See the [assembly writing rules](references/phase1-design.md#writing-rules--assembly-document).
- The script verifies that the file name of each document and of each planned target states a role, that the role agrees with the document's `parts` and partial marker, that a tree declares at least one `parts` or `depends` item, that both ends of a `depends` are the same file kind, that a leaf depends on leaves only, that a partial leaf declares no `depends`, and that neither `parts` nor `depends` forms a cycle. It enforces at most one direct `parts` parent per normalized target path, including planned targets. It verifies that each ordinary `sd` is reachable from a `bd` through `parts`, and that each partial leaf has an incoming `parts` or `depends` from another document. It also checks every direct entry in each scanned forest folder against the folder rules above. Phase 1 verifies what the script does not: the scope of each link, the dependencies between `bd` documents, and that no `depends` joins documents above or below each other along `parts`.

### Query and Adoption

```text
node <skill-root>/scripts/list-relations.mjs [-a <document> [-f <relations>] [-d <depth>]] [-t <tag>] [<repository-root>]
```

- The root defaults to the current directory; workflow queries MUST pass the full repository's root explicitly. Resolve `-a` document paths from the current directory. `-f` combines `p` parents, `c` children, `d` dependencies, and `u` dependents, each letter at most once. The default is `pcdu`. `-d` takes a positive integer depth, defaults to `1`, and accepts `a` for unlimited depth.
- `-t` lists candidate documents by effective tag. Use `-a` on a candidate to see its relations. With neither option, the script lists all declared relations and tags. MUST NOT combine `-a` and `-t`.
- Two queries carry names that other sections use. The ancestor query is `-a <document> -f p -d a <repository-root>`: every `parts` ancestor of the document. The dependent query is `-a <document> -f u <repository-root>`: its direct dependents.
- Output is TSV. Edge rows contain source, `parts` or `depends`, target, reason, and optional `planned`. Reverse queries retain the original source and target. Tag rows contain document, `tag`, name, and optional `inherited`.
- The script validates all documents in the scan, including when a query is given. File or configuration errors return `1`. Invalid arguments return `2`. Option syntax is checked first, then the configuration, then the values of `-a` and `-t`, and the first failure decides the code. A successful validation returns `0`.
- Adopt this workflow only after [list-relations.mjs](scripts/list-relations.mjs) passes a no-option check against the actual repository root. Generated copies that duplicate sources MUST be excluded.
- If headers are missing or file names state no role, MUST stop and report the files for the user's migration decision. When the user authorizes that migration, or when a target with several `parts` parents has to be migrated, load [Adoption And Migration](references/adoption.md).
- Every impact query requires exit `0` before treating stdout as the complete result. On nonzero, use stdout for diagnostics only. Fix errors caused by the current edits and retry. Stop and report errors outside the task and pre-existing errors found outside a phase. Within Phase 1, fix in-scope errors through the normal gates. In Phase 3, return pre-existing graph errors in scope to Phase 1. The Phase 3 rule for correcting an existing partial leaf's contract still applies.

## Deferred Change Plans

- Create a plan file, `sd-<role>-<feature>-plan.md`, beside its companion design document, an existing `sd-<role>-<feature>.md`, only when the user wants to record a module change for later execution. Removing the `-plan` suffix MUST yield the companion design document's basename. When the change has no existing `sd` to sit beside, MUST stop and ask the user whether to create its design through Phase 1 first or to track the work outside this skill. MUST NOT create an `sd` only to hold a plan.
- A plan file MAY hold more than one deferred-change entry. A delivered design document keeps attracting change requests over time, and each MAY be recorded before its turn to execute arrives. Separate entries with a blank line, a `---` line on its own, then another blank line — the surrounding blank lines MUST both be present, because a `---` line directly under a paragraph is read as a heading underline rather than a separator. The file MUST NOT open with a `---` line, which at the top of a file reads as a frontmatter delimiter instead. Entries MUST be appended in the order they were recorded, and each MUST be self-contained: nothing in it depends on reading another entry in the same file.
- Each entry MUST open with the reason it exists — the requirement or observation that made the change necessary — before the delta itself. That reason is what lets a later reader judge whether the entry is still worth executing once the situation that prompted it has faded from memory. Beyond the reason, an entry MUST contain only the intended future delta and the execution, migration, or verification notes needed to resume it. It MUST NOT present proposed behavior as current fact or as confirmed specification. Phase 1 MUST revalidate the proposed behavior, and Phase 2 MUST revalidate any concrete examples.
- A plan file MAY remain unlinked from every document. Assembly and design documents MUST NOT add a structural edge to it merely for discoverability; the plan file MAY link outward to the current design or code for context.
- A deferred-change entry MAY remain deferred for any length of time. To review outstanding plans, run [list-plans.mjs](scripts/list-plans.mjs) against the repository root, as `node <skill-root>/scripts/list-plans.mjs <repository-root>` (see [Scripts](#scripts)), then read each reported file and summarize the work that remains in every entry it holds. The search does not apply the `exclude` list of `docs/code-mereology.json`: it also reports the plans it finds inside an excluded directory. When such a plan is a generated copy, count it and its source as one item.
- Whenever a phase selects or walks a design document, derive the path of its plan file and read that file if it exists. This filename lookup preserves cold-load discovery without adding the plan file to the document graph.
- When the user chooses one entry to execute, [Phase Routing](#phase-routing) selects the phase; the file's other entries stay deferred. When the entry affects several leaves, it stays until every leaf it affects is delivered. Keep the entry while Phase 1 updates and confirms the companion design document, Phase 2 freezes the SBE in failing tests, and Phase 3 implements it. The entry carries intent across a pause but never replaces an artifact required by those phases.
- After one entry's work is delivered and the required tests are green, verify the companion design document and every affected assembly, parent, or dependent document describe the delivered behavior. Delete that entry in the same change once verified, keeping exactly one blank-line/`---`/blank-line separator between each pair of entries that remain adjacent afterward. Delete the whole file only once no entry remains. MUST NOT delete an unfinished entry; an absent file means no deferred work remains for that design document.
- The `-plan.md` suffix and the `(planned)` link marker are unrelated. [list-plans.mjs](scripts/list-plans.mjs) discovers deferred-change files; [list-planned.mjs](scripts/list-planned.mjs) discovers unresolved targets promised inside design documents.

Two entries in one plan file look like this:

```markdown
Why: <the requirement or observation that made this entry necessary>

<the intended delta, plus any execution, migration, or verification notes>

---

Why: <the reason the next entry exists>

<its own delta and notes>
```

## Scripts

- `<skill-root>` is the directory holding this `SKILL.md`, the parent of `references/`. MUST resolve it from where the skill was loaded, and MUST NOT hard-code an installation path: the skill is distributed as a plugin and lands wherever the host installs it.
- Run each script as `node <skill-root>/scripts/<name> <arguments>`. Exit code `0` means the run succeeded. Each item below states when its script returns `1` or `2`.
    - [list-relations.mjs](scripts/list-relations.mjs): validates the document graph and answers relation and tag queries. [Query and Adoption](#query-and-adoption) gives its arguments, output, and exit codes. The last item of [Document Attributes](#document-attributes) lists what it verifies and what Phase 1 verifies instead.
    - [count-lines.mjs](scripts/count-lines.mjs) `<file>...`: prints the counted lines, a tab, and the path of each document. It returns `1` when a file cannot be counted, e.g. a Mermaid block that is never closed, and `2` when no file is given. It only counts, so exit code `0` does not mean a document is within the limit.
    - [list-planned.mjs](scripts/list-planned.mjs) `<file>...`: prints `<file>:<line>`, a tab, and the target of each text shaped like an inline link and followed on the same line by `(planned)`, with any whitespace between them, whose label holds no square bracket and whose parentheses hold only a non-empty target, with no title, whitespace, or closing parenthesis. It returns `1` when a file cannot be read, which includes a directory, and `2` when no file is given. It matches by shape alone: it also reports such text inside inline code or after an escaped bracket, and does not check whether the target exists. It skips such text directly after `!`, which is image syntax, even when that `!` is escaped.
    - [list-plans.mjs](scripts/list-plans.mjs) `[<path>...]`: prints each `sd-*-plan.md` it reaches below a given directory, and a given file whose own name matches; with no path it searches the current directory. It returns `1` when a given path does not exist or a directory it descends into cannot be listed, and never `2`. It does not open the files it reports. While descending from a given directory it skips `.git`, `.hg`, `.svn`, `.worktree`, and directory links below it. It does not apply the `exclude` list.

## Cross-Phase Rules

- An assembly document or a design document MUST NOT contain code. An assembly document or a leaf MUST NOT contain a code block other than Mermaid. Interfaces and data views MUST be expressed as Markdown links to the target code, because duplicated detail drifts away from the code it describes.
- An assembly document or a design document MUST describe behavior and caveats. It MUST NOT duplicate algorithms, control flow, or field-level structure, and MAY name a current implementation only when that choice materially defines the module boundary, the observable behavior, or a compatibility contract; every implementation it names MUST meet that condition on its own.
- Wherever a document can show a relationship, a data flow, or a state transition as a diagram, it MUST use Mermaid. Every assembly document and design document this skill produces is written for a human reader: present as much of it as possible visually in Mermaid, so the reader carries less load.
- Mermaid blocks MUST use exactly three backticks and the lower-case `mermaid` info string, with no extra fence attributes, and MUST start in column one. Four-backtick fences, tilde fences, and diagrams indented inside a list item or blockquote MUST NOT be used, because the line count depends on that canonical form and a large diagram reads poorly inside a container.
- One design document MUST NOT exceed 300 counted lines. A `bd` and the `sd-*-plan.md` and `sd-*-perf.md` companion files carry no limit, because the limit measures the cognitive load of one module's design. Counted lines = total file lines minus every line inside a `mermaid` fenced block, fence lines included.
- Exceeding 300 counted lines means the module carries too much cognitive load. Splitting into sub-modules is the only permitted response. Deleting caveats, compressing prose, or moving text into Mermaid to lower the count MUST NOT be done.
- After editing an `sd`, run [count-lines.mjs](scripts/count-lines.mjs) on it and compare the printed count with 300; MUST NOT judge the limit by the exit code, which reports whether the command succeeded, not whether the limit holds. After the last edit of a batch that changes a `bd` or an `sd`, run the no-option check in [Query and Adoption](#query-and-adoption); it MUST exit with `0`. The check can fail between the steps of a batch, e.g. once a planned document named in a header exists and its `(planned)` marker is still in place.
- A link whose target does not exist yet MUST carry the marker `(planned)` immediately after it, with nothing or one ASCII space (`U+0020`) between them, and MUST lose that marker once the target exists. It MUST be in the canonical form that [Content Rules](#content-rules) define for a relation link; the comments in [list-planned.mjs](scripts/list-planned.mjs) state which characters count as whitespace there. Reference-style links and images MUST NOT be used for it, and it MUST NOT directly follow a `!`, escaped or not. The planned-link shape MUST NOT appear anywhere it is not a genuine promise — not as an inline-code example, not inside a diagram — because the tooling reads shape alone, and a promise it cannot see reads as a promise already kept. The marker is what lets a reader tell a promise from a fact, and what lets the phase responsible for clearing it find every one by search.
- The user confirms each `bd-*.md` before the agent descends into its modules, confirms each `sd-*.md` level before descending to its children, and confirms the failing tests carrying the frozen SBE before any implementation is written. MUST NOT skip a gate.
- Establish that a document or a test set is confirmed, and which tests passed before Phase 2 began, from the current conversation or from what the user supplies. Before implementation starts or resumes, this applies to both the leaf's design document and its failing test set. When evidence is missing, ask the user in one question about every missing item and about nothing else; a confirmation obtained this way refers to the content as it is now. MUST NOT infer confirmation from a file's existence or from a commit.
- Phase 2 and Phase 3 run once per leaf. When Phase 1 leaves several leaves open, the user chooses which one to take next. When the chosen leaf declares in `depends` a leaf that does not provide the needed capability yet, whether or not that leaf has other code, that leaf MUST go through Phase 2 and Phase 3 for that capability first; otherwise the chosen leaf's tests fail on something it does not own. Tell the user why the order changed. When that work is outside what the user asked for, MUST stop and ask instead of starting it.
- Heading wording is the project's to choose, but MUST stay consistent across its documents: reuse the headings an existing document of the same kind already uses.

## Code Changed Outside A Phase

- Not every code change arrives through a phase. When one does not, the documents still MUST NOT be left describing something the code no longer does.
- This section applies while module boundaries and observable behavior stay the same; for any other change, [Phase Routing](#phase-routing) selects the phase. Before changing existing code, collect the candidate documents: every `sd-*.md` in the code's folder or in a folder above it, and every `sd-*.md` that links to the file, leaving out `-plan` and `-perf` companion files. Choose the owning document among them by the behavior being changed, each leaf's responsibility, and the leaf the existing tests name. When there is no candidate or none of them owns that behavior, change the code directly. When one owns it, run the ancestor query and the dependent query of [Query and Adoption](#query-and-adoption) for it and use each relation's reason to select affected documents. Follow that section on failure.
- After the change, check each one found against what the code now does, and correct every statement that has stopped being true.
- Where the change moved the module boundary or altered behavior a caller can observe, correcting the prose is not enough — that is a design change, so return to Phase 1 rather than quietly reshaping the document to fit what was just written.
