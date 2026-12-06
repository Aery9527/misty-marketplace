# Phase 4 — Performance Verification

## Purpose

Establish whether a finished feature meets a performance target, and record a
baseline any later optimization can be judged against. Success means a measured
number sitting next to an agreed target.

## Before Starting

- The feature MUST be implemented with its tests passing. If it is not, finish Phase 3 first — a baseline taken from unfinished code measures nothing.
- The code being measured MUST be committed, because each entry records the commit it was measured at. When the working tree differs from that commit in the measured code, MUST stop and ask the user; MUST NOT record a commit that does not hold the measured code.
- This phase is optional and MAY be entered at any later time, including long after Phase 3 closed. MUST NOT treat it as a mandatory step of every feature.
- The record sits beside an existing `sd`. When no `sd` owns what is measured, e.g. an end-to-end path whose common owner is a `bd`, MUST stop and ask the user whether to measure each module instead or to keep the record outside this skill. MUST NOT create an `sd` only to hold the record.

## Workflow

1. When the user has already asked for a measurement, ask only what is still undecided about it, e.g. whether it is a benchmark or a load test. Otherwise ask whether this feature needs one; if the answer is no, end the phase here.
2. Agree on the performance target before measuring: throughput, latency percentile, and resource ceiling. A measurement with no target cannot be judged.
3. Write the benchmark or load test next to the code it measures.
4. Record the result in `sd-<role>-<feature>-perf.md`, beside the code it measures and next to that module's design document. Each entry MUST carry the target, the commit it was measured at, the environment, and the numbers — the commit pins down both when it ran and which code it ran against, and a number without its environment cannot be reproduced. Keep the three most recent entries; when a fourth arrives, drop the oldest, which stays available in version history. MUST NOT rewrite an entry that remains, because comparing against a number that was quietly changed proves nothing.
5. Present the result against the target and let the user decide whether optimization follows.

## Rules

- The record MUST be organized in this order: the current performance target, then the measurements with the newest last. Each measurement keeps the target it was measured against; when the target changes, update only the one at the head of the file.
- MUST NOT optimize before a baseline exists.
- MUST NOT change observable behavior during optimization. The frozen SBE tests MUST stay green throughout.
- If the target cannot be met without changing behavior, MUST return to Phase 1 — that is a design decision, not a tuning task.

## Exit Artifacts

- A benchmark or load test living beside the code it measures.
- `sd-<role>-<feature>-perf.md` holding the three most recent measurements, each with its target, commit, environment, and numbers.
- A user decision on whether optimization follows.
