# Adoption And Migration

## Purpose

- Bring an existing repository to the state in which the no-option check of [list-relations.mjs](../scripts/list-relations.mjs) passes. [Query and Adoption](../SKILL.md#query-and-adoption) requires that check before the workflow is adopted.

## Before Starting

- To migrate headers and file names, the user MUST have authorized the migration after the affected files were reported.

## Migrating Headers And File Names

1. Classify affected files by purpose. Standalone records previously skipped as `bd-*-plan.md` or `bd-*-perf.md` MUST get names without the `bd-` or `sd-` prefix. Determine the role, header, and file name for each assembly or design document.
    - When migrating earlier role names, replace `bd-atlas-` with `bd-forest-`, `bd-map-` with `bd-tree-`, and `sd-branch-` with `sd-bough-`. Rename any folder named after a renamed forest and update paths as in [Role Change](phase1-design.md#role-change).
2. For each affected `code-mereology-leaf` test header, verify that exactly one confirmed leaf owns every behavior tested in that file. Use the document's responsibilities and coverage, including any partial marker. MUST NOT infer ownership from file locations. When the file's cases are verified to belong to several leaves, split it as [Promotion Lifecycle](phase1-design.md#promotion-lifecycle) states and verify each resulting file. If an owner still cannot be verified, MUST stop and report the test file before migrating.
3. Update headers and rename the files in the same change. For each renamed `sd`, rename any matching `-plan` and `-perf` companion files in that change. MUST search the repository for each old file name and update relation headers and other references. Update the test headers to point to the verified leaf.
4. MUST check the affected scope and `depends` rules specified in [Document Attributes](../SKILL.md#document-attributes) and rerun the no-option check before adopting the workflow.

## Migrating Several `parts` Parents

- Use the diagnostic to identify every source. Confirm which directly assembles the target. Reconnect consumers via role-appropriate `depends`, or establish a separate owner for a distinct responsibility. Check scope, dependencies between ancestors and descendants, cycles and effective tags before rerunning full validation.
