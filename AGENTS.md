# SECTOR ZERO — Project instructions

Read [docs/MASTER-PLAN.md](docs/MASTER-PLAN.md) before implementation. This is the current owner-approved direction and index to all design documents and prototypes. Read the relevant linked specification before changing a subsystem.

**Release scope freeze:** follow [docs/RELEASE-PLAN.md](docs/RELEASE-PLAN.md) for the current task order and acceptance gates. Complete the existing GDD v1.0–1.7 scope before release 1.0. Do not start REWORK or add new features outside that scope. Preserve and report interrupted work; check current branch dependencies before implementation.

- Work on the requested milestone only; do not implement the entire roadmap in one task.
- Inspect existing local work, current main and open PRs before resuming. Preserve unfinished work.
- Preserve modular architecture, fixed-step simulation, save compatibility and archived builds.
- Maintain Safari/iPhone and GitHub Pages compatibility; use relative paths.
- Do not silently substitute static mocks for functioning gameplay. Concept art is not a game asset. The approved resonant art direction uses natural rounded proportions like the operator, not Roblox/blocky shapes.
- Keep gameplay fictional and non-graphic. Use earned in-game resources and fixed, transparent rewards.
- Use separate feature branches, run existing and targeted tests, report limitations honestly, provide a testable preview and create a PR. Do not merge main without owner approval.
- Do not overwrite or delete design docs, prototypes or other active work. If conflicting requirements occur, report them and follow the latest explicit owner decision in the master plan.
