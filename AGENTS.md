# AGENTS.md — WWM Combo Meta

## Project Context
- Project: **WWM Combo Meta** — a React + TypeScript strategy web app for *World War Machine* tank and airplane merges and attack/deffence combinations (tanks, airplanes, and leaders).
- Keep changes small, clear, and scoped to the task. Prefer existing patterns and components before creating new files or abstractions.

## Commands
- Install: `npm install`
- Dev server: `npm run dev`
- Build (includes TypeScript check): `npm run build`
- Lint: `npm run lint`
- Preview build: `npm run preview`
- Note: No test runner is configured in `package.json` yet; do not run or claim test results unless a test setup is added.

## Coding Rules
- Use functional React components and clean TypeScript types (avoid `any` unless clearly justified and local).
- Only edit files needed for the requested task. Avoid unrequested rewrites or unrelated refactoring.

## Safety Rule (No Blind Changes)
- Never make blind changes: read relevant files first, identify the cause or requirement clearly, and state a short plan before making non-trivial edits.
- Do not delete, rename, or restructure files or folders unless explicitly requested.
- Do not weaken checks or hide errors just to get a passing result.

## Expected Output
- List modified or created files.
- List commands run (or explain why none were run yet).
- Note check/build status and any open assumptions or risks.