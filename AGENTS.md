# kt-gracie — AI Agent Project Guide

> Canonical agent instructions (`CLAUDE.md` symlinks here). Toolchain setup lives in `README.md`, CI pipeline in `.github/workflows/ci_cd.yml`, and regression history in `docs/review-incidents.md`.

## Architecture & Toolchain

Internet Computer (IC) application using **Motoko** canisters (`dfx 0.31.0`, `mops`) and a **Node.js 24** frontend workspace:

- `dfx.json` / `canister_ids.json` — IC canister configuration and IDs
- `mops.toml` / `mops.lock` — Motoko package dependencies (`mops install`)
- `src/` — Canister backend and frontend application sources
- `test/` — Test suites
- `scripts/ic-up.sh` & `scripts/ic-reset.sh` — Local IC replica startup/reset helpers

## Commands & Pre-PR Verification

```bash
npm ci                 # Install JS workspace dependencies (Node >= 22.14 / CI uses Node 24)
mops install           # Install Motoko packages
npm run build          # Build all workspaces (runs prebuild first)
npm test               # Run workspace test suites
```

Active integration branch is `develop` (CI runs on PRs targeting `main` and `develop`).

## Iron Rules

1. **Match CI toolchain versions:** CI pins Node 24, `dfx 0.31.0`, and `mops` — keep changes compatible with `.github/workflows/ci_cd.yml`.
2. **Never commit local replica state or credentials** (`.dfx/`, identity PEM files, `.env*`).
3. **Never modify `canister_ids.json` production IDs** unless explicitly instructed for a deployment.
4. **Verify before pushing:** Run `npm run build` and `npm test` (plus local `dfx` replica check when touching Motoko canisters). Preserve commits with `gh pr merge --merge` (never squash).
