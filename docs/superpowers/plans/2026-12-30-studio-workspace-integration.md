# Design Studio and Model Workspace Integration Plan

> **For agentic workers:** execute inline in this Codex session; do not delegate.

**Goal:** Preserve the latest Design Studio at `/` and add the Model Workspace at `/models`.

**Architecture:** Merge current `origin/main` into `feat/model-workspace`. Move the current main app component into a standalone Studio page routed at `/`, keep a small root component with `RouterOutlet`, and retain the existing lazy authenticated model routes. Add cross-navigation and update local-development docs.

**Tech stack:** Angular 22, standalone components, Angular Router, SSR server routes.

**Spec:** `docs/superpowers/specs/2026-12-30-studio-workspace-integration-design.md`

## Global constraints

- Keep the Design Studio visible at `/` and the model workspace at `/models`.
- Keep `/login` and `/register` client-rendered and `/models` session-guarded.
- Preserve the studio's viewer, comparison, and Ollama behavior.
- Do not add or run tests; run a production build and `git diff --check`.

## Tasks

### Task 1: Merge latest frontend main

- Merge `origin/main` into the feature branch.
- Resolve overlap in root app files by preserving main's Design Studio files for extraction and retaining the model workspace route/services.
- Check the merge result before continuing.

### Task 2: Route both workspaces

- Extract main's current app class/template/styles into `src/app/features/studio/studio-page.*` without changing studio behavior.
- Keep `src/app/app.*` as the root router shell.
- Route `/` to the studio page and retain `/login`, `/register`, and guarded `/models`.
- Keep public routes server-rendered as currently intended and private routes client-rendered.

### Task 3: Add navigation and update docs

- Add a link from the Design Studio header to `/models`.
- Add a link from the Model Workspace top bar to `/` with English and German copy.
- Update the frontend README so both workflows and local API requirements are documented.
- Preserve main's title, favicon, global typography, and existing studio styling.

### Task 4: Verify and publish

- Run `npm run build` and `git diff --check`; do not run the test suite.
- Review the merge diff for removed studio features and unrelated changes.
- Commit the integration and push the updated feature branch.
