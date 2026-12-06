# code-mereology

- A development workflow in which design documents define module boundaries and behavior, and tests hold the specification: the confirmed concrete examples.
- Its durable outputs are tests, implementation code, and an optional performance record.
- It takes its name from mereology, the study of part-whole relations. The difference between a module being part of something and merely depending on it runs through its entire document model.

## Quick Navigation

- [What Problem It Solves](#what-problem-it-solves)
- [The Four Phases](#the-four-phases)
- [Document Model](#document-model)
- [File Naming](#file-naming)
- [Decisions Worth Knowing](#decisions-worth-knowing)
- [Where The Rules Live](#where-the-rules-live)

---

## What Problem It Solves

- Design documents rot: they describe how something works, the code moves on, and a year later nobody trusts the document enough to read it.
- This skill's answer is to give the document less to be wrong about:
    - A design document states what a module does, what it owns, and what to watch out for — never how it does it.
    - Interfaces are Markdown links into the real code rather than copies of it.
    - Behavior is pinned by tests rather than prose.
    - What remains in the document is the part that changes slowly.
- There is no durable implementation-plan or standalone SBE document:
    - A temporary `sd-*-plan.md` may preserve one or more proposed changes, as separate entries, while they are deferred, but none is current design or confirmed specification. Each entry is deleted after its own delivery.
    - Frozen examples live only in failing tests, which cannot drift from the code without turning red.

[Back to top](#quick-navigation)

---

## The Four Phases

- Each phase is loaded on its own.
- A phase states what it needs before starting and what it produces, so any one of them can be picked up cold.

```mermaid
flowchart TD
    Plan["Deferred change plan<br/>temporary intent outside the phases"]
    Design["Phase 1 — modular design<br/>documents and module boundaries"]
    subgraph PerLeaf["Once per leaf module"]
        Spec["Phase 2 — SBE as failing tests<br/>examples become red tests"]
        Build["Phase 3 — implementation<br/>turn them green, one at a time"]
    end
    Measure["Phase 4 — performance<br/>optional, any time later"]

    Plan -.->|"user chooses to execute"| Design
    Design -->|"user confirms each document"| PerLeaf
    Spec -->|"user confirms the failing tests"| Build
    Build -.->|"if it is worth measuring"| Measure

    classDef gated stroke:#1f6feb,stroke-width:2px
    classDef optional stroke:#797979,stroke-width:2px,stroke-dasharray:4 2
    class Design,Spec,Build gated
    class Measure,Plan optional
```

- The two solid arrows are user gates. Nothing proceeds past them on the agent's own judgement:
    - The user confirms every document before its modules are opened.
    - The user confirms the failing tests before a line of implementation is written.
- Phases 2 and 3 run once per leaf module.
- A deferred entry starts at Phase 1. When its execution resumes after a pause, it re-enters by what the user has already confirmed for it: Phase 1 while its design change is unconfirmed, Phase 2 while the design is confirmed and the failing tests are not, Phase 3 once both are confirmed.

[Back to top](#quick-navigation)

---

## Document Model

- Documentation descends through two layers:
    - A topic layer says what the assembled whole delivers.
    - A module layer says what one component does and where its boundary lies.
- Readers enter through a topic and descend into components.

```mermaid
---
config:
  layout: dagre
  flowchart:
    wrappingWidth: 320
---
flowchart TD
    accTitle: Document model
    accDescr: The parts and depends relations each of the four document roles can have, and the interface link from a leaf to code.
    subgraph TopicLayer["Topic layer — under docs/"]
        Forest["bd-forest-checkout.md"]
        TreePayment["bd-tree-payment.md"]
        TreeOrder["bd-tree-order.md"]
        TreeMember["bd-tree-member.md"]
    end

    subgraph ModuleLayer["Module layer — beside the code"]
        BoughOrder["sd-bough-order.md"]
        BoughPayment["sd-bough-payment.md"]
        Cart["sd-leaf-cart.md"]
        Charge["sd-leaf-charge.md"]
        Refund["sd-leaf-refund.md"]
        Risk["sd-leaf-risk.md"]
        Ledger["sd-leaf-ledger.md<br/>partial leaf"]
        Code["charge.go"]
    end

    Forest -->|"parts"| TreePayment
    Forest -->|"parts"| TreeOrder
    Forest -.->|"depends"| TreeMember
    TreeOrder -.->|"depends"| TreePayment
    TreeOrder --->|"parts"| BoughOrder
    TreePayment -.->|"depends"| TreeMember
    TreePayment -->|"parts"| BoughPayment
    TreeMember -->|"parts"| Risk
    BoughOrder -.->|"depends"| BoughPayment
    BoughOrder -->|"parts"| Cart
    BoughPayment -->|"parts"| Charge
    BoughPayment -->|"parts"| Refund
    BoughPayment -.->|"depends"| Risk
    Refund -.->|"depends"| Charge
    Charge -.->|"depends"| Ledger
    Charge ==>|"interface link"| Code

    classDef topic stroke:#1f6feb,stroke-width:2px
    classDef module stroke:#2ea043,stroke-width:2px
    classDef partial stroke:#2ea043,stroke-width:2px,stroke-dasharray:6 3
    classDef code stroke:#797979,stroke-width:2px,stroke-dasharray:4 2
    class Forest,TreeOrder,TreePayment,TreeMember topic
    class BoughOrder,Cart,BoughPayment,Charge,Refund,Risk module
    class Ledger partial
    class Code code
```

- The thick arrow is an interface link from the body of a leaf to code, and is not a document relation.
- How `parts` and `depends` differ:
    - Solid arrows are `parts` and dashed arrows are `depends`; both are declared in a document's header.
    - `parts` is "what I am made of" and `depends` is "whose help I need". For example, my home is made of a living room and a bedroom (`parts`), and buying it needs a bank loan (`depends`).
    - `parts` passes tags down, and `depends` does not.
    - Each component has at most one direct owner. Only the source describes the relationship. A component describes what it delivers without identifying its owner or consumers.
- The table below lists every relation each role can have, with examples from the diagram:

| Role | `parts` link to | `depends` link to | Example in the diagram |
|------|-----------------|-------------------|------------------------|
| forest | `bd` | `bd` | `bd-forest-checkout.md` is made of the payment and order topics, and needs the outcome of the member topic |
| tree | `sd` | `bd` | Payment owns its payment bough and needs a risk verdict from the member topic |
| bough | `sd` | `sd` | `sd-bough-payment.md` is made of charge and refund, and needs risk checking; `sd-bough-order.md` needs the whole payment concept |
| leaf | forbidden | leaf | `sd-leaf-refund.md` needs the capability of charge |
| partial leaf | forbidden | forbidden | `sd-leaf-ledger.md` entered because `sd-leaf-charge.md` depends on it, and no tree links to it yet |

- Here the member topic owns risk checking. If risk becomes a topic of its own, move the `parts` entry from the member tree to the risk tree and redirect the payment tree's dependency to that provider. If membership still needs the result, its tree also depends on the risk tree. With the same path and contract, the risk leaf and the payment bough that uses it need no edits.
- Neither `parts` nor `depends` forms a cycle.
- A tag is a label on a document, such as `frontend` or `backend`, written on the `tags` line of the header. It finds the documents related to a topic:
    - The available tags and their descriptions are registered in `docs/code-mereology.json` at the repository root.
    - [list-relations.mjs](scripts/list-relations.mjs) lists the documents that carry a tag with `-t <tag>`, including tags inherited along `parts`. A local declaration takes precedence when the same tag is inherited. Moving a node changes only the inherited contribution.
- [list-relations.mjs](scripts/list-relations.mjs) follows the links between documents in their headers. Phase 3 uses it in reverse to find affected parents and dependents.

[Back to top](#quick-navigation)

---

## File Naming

| Name | Lives | Subject |
|------|-------|---------|
| `bd-forest-<topic>.md` | `docs/` at a scope root, or the folder in it named after its parent forest | An assembly made of other assemblies: how they relate and what holds between them |
| `bd-tree-<topic>.md` | `docs/` at a scope root, or the folder in it named after its forest | An assembly made of modules: what the assembled whole delivers, e.g. a business requirement, an architectural account, an end-to-end data flow |
| `sd-bough-<feature>.md` | Beside the code it describes | An abstract concept made of sub-modules: how they compose into it |
| `sd-leaf-<feature>.md` | Beside the code it describes | One module: its responsibility, boundary, and caveats |
| `sd-bough-<feature>-plan.md`<br/>`sd-leaf-<feature>-plan.md` | Beside the design document that has the same name without `-plan` | Temporary work intended for later, one or more `---`-separated entries per file; outside the document graph, each entry deleted after its delivery |
| `sd-bough-<feature>-perf.md`<br/>`sd-leaf-<feature>-perf.md` | Beside the code it measures, next to the design document that has the same name without `-perf` | The three most recent performance measurements, each pinned to a commit |
| `docs/code-mereology.json` | `docs/` at the repository root | Repository-wide code-mereology settings. The current keys are `tags` (the tag table) and `exclude` (directories skipped by the document scan). See [Content Rules](SKILL.md#content-rules). |

- The second part of a `bd-` or `sd-` file name is the document's role, so a file listing shows what each document holds. The role follows from what the document is made of, and [list-relations.mjs](scripts/list-relations.mjs) rejects a name that disagrees.
- A monorepo nests the same model:
    - A forest in the `docs/` at the repository root says how the submodules assemble. A root tree that only consumes outcomes can leave `parts` empty and depend on the submodule topics that supply them.
    - The `docs/` at each submodule root says how its own internals work.
- One `docs/` may nest it too: a forest groups the modules into child assemblies, e.g. one per layer.
    - The forest says how the groups relate.
    - Each child says what its group holds.
    - The children of `docs/bd-forest-web.md` can go into `docs/bd-forest-web/`. That folder holds only `bd` files directly linked by the forest's `parts` and has no subdirectories. A standalone tree stays directly in `docs/`.

[Back to top](#quick-navigation)

---

## Decisions Worth Knowing

- **Frozen examples live only in tests.** A deferred entry may carry provisional examples as proposal input, but Phase 2 revalidates them and writes the confirmed cases as failing tests. The entry stays until its work is delivered, the required tests are green, and the affected documents are verified. It is then deleted in the same change rather than becoming a second source of truth.
- **Deferred plans are intent, not specification.** They may remain unlinked and wait until the user chooses to execute them. Execution still passes through the normal design and test gates; once the work and design documents agree, the entry is deleted.
- **A plan entry leads with why, not just what.** A design document keeps attracting change requests after delivery, so one plan file may hold several `---`-separated entries recorded at different times. Each opens with the requirement that prompted it — the delta alone can't tell a later reader whether it's still worth doing once the situation behind it is forgotten.
- **A design document is capped at 300 lines, diagrams excluded.** Going over means the module carries too much responsibility. The only response is to split it into smaller modules. Compressing the module's information to fit the limit is forbidden.
- **The user prunes the tests, not a checklist.** Judging concrete inputs and outputs is easier than judging abstract descriptions of them, so what gets reviewed is the tests themselves rather than a list of cases to tick off.
- **Every test file names its design document in a header comment.** Without the comment, a second design document in the same folder makes it impossible to tell which design document owns the test.
- **An existing module gets documented one capability at a time.** A new use of an undocumented module starts with a `partial leaf` that covers only the capability needed, with a marker listing what it covers. Phase 2 can write tests only for capabilities the document already covers; when it needs another one, Phase 1 adds it to the document first. Once every capability of the module is covered, remove the marker: the document becomes an ordinary leaf, reachable from a tree through `parts`, directly or through a bough.
- **The file name states the role.** Each document is a forest, a tree, a bough, or a leaf, and the name says which. When the role changes, e.g. a leaf is split into a bough, the file is renamed and every reference to the old name is updated in the same change.
- **Relationships are declared in headers.** `parts` identifies the modules that make up a document's subject. `depends` identifies the capabilities the subject needs from elsewhere. The reason beside a link helps readers decide which documents to open.
- **Relationships have no cycles.** Neither `parts` nor `depends` may form a cycle. A cycle means a shared contract wants extracting or a responsibility sits on the wrong side of a boundary, and [list-relations.mjs](scripts/list-relations.mjs) reports it as an error.
- **Tags follow composition.** A tag declared on a topic is inherited by the documents below it, so each module can omit the repeated tag declaration. One query then finds all the related modules.

[Back to top](#quick-navigation)

---

## Where The Rules Live

- This file is an overview.
- The rules an agent actually follows are in [SKILL.md](SKILL.md) and the phase references it routes to:
    - [Phase 1 — Modular Design](references/phase1-design.md)
    - [Phase 2 — SBE As Failing Tests](references/phase2-sbe.md)
    - [Phase 3 — Implementation](references/phase3-tdd.md)
    - [Phase 4 — Performance Verification](references/phase4-benchmark.md)
- [Adoption And Migration](references/adoption.md) holds the migration steps. [SKILL.md](SKILL.md#query-and-adoption) states when to load it.
- The bundled scripts:
    - [count-lines.mjs](scripts/count-lines.mjs) counts the lines the limit applies to.
    - [list-planned.mjs](scripts/list-planned.mjs) lists the links marked `(planned)`.
    - [list-plans.mjs](scripts/list-plans.mjs) finds deferred plans.
    - [list-relations.mjs](scripts/list-relations.mjs) validates the document graph and queries links and tags.

[Back to top](#quick-navigation)
