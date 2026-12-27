# CLAUDE.md - Overwatch

The global `~/.claude/CLAUDE.md` applies. These rules make Overwatch's Git lifecycle explicit.

## Git Workflow

- Treat `main` as integration-only. Before substantive work, create a typed branch such as `feat/<topic>`, `fix/<topic>`, `refactor/<topic>`, or `phase-<number>-<topic>`.
- Keep the primary checkout on `main`; create at most one active linked feature worktree under `.worktrees/<branch>`, and remove merged or obsolete worktrees and branches only after verifying all unique changes are committed or migrated.
- After each coherent feature, fix, or significant update passes its relevant tests and review, create a focused local commit automatically. Use conventional commit messages and keep unrelated changes in separate commits.
- Update `PROGRESS.md` when verified project state changes, and commit that record separately from implementation when practical.
- Never commit secrets, generated local evidence, exported session transcripts, or known-failing work. Stage explicit paths instead of `git add .`.
- Before a PR, run the relevant backend tests and Ruff checks, frontend tests/build when affected, `git diff --check`, and a final code review.
- Pushes, PR creation, and merges require explicit user approval. The user performs the final merge unless they explicitly delegate it.

## Run and check

- Start: `docker compose up -d postgis redis api`, then in `frontend/` run `npm run dev -- --port 5173 --strictPort`. Console at http://localhost:5173, health at http://localhost:8000/health.
- Backend: `docker compose run --rm --no-deps api ruff check src tests`, the same with `ruff format --check src tests`, then `docker compose exec -T api pytest -q`.
- Frontend, in `frontend/`: `npm run build`, then `npm run test -- --pool=forks --no-file-parallelism`. CI builds the frontend but does not run its tests, so run them here.
- AgentProof also uses port 8000. Stop it first, or point the frontend elsewhere with `VITE_API_PROXY_TARGET`.
- Before quoting a detector result, read the corrected figures in `CONTEXT.md`.
