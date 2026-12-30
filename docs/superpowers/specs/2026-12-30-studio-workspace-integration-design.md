# Design Studio and Model Workspace Integration

## Intent

Preserve the Design Studio added to frontend `main` while adding the customer
Model Workspace already implemented on `feat/model-workspace`.

## Routes

- Keep the Design Studio at `/`.
- Keep login and registration at `/login` and `/register`.
- Keep the authenticated Model Workspace at `/models`.
- Add visible navigation between the Design Studio and Model Workspace.

## Approach

Turn the existing Design Studio root component into a routed page and make the
application root a small router shell. This keeps the current studio template,
viewer, and local Ollama workflow intact while the existing lazy, guarded model
workspace remains a separate route. Replacing the home page with the model
workspace would discard the newer main experience, and nesting both full-screen
workspaces in one component would couple unrelated state and layouts.

## Constraints

- Preserve existing Design Studio behavior and assets.
- Keep authenticated routes client-rendered.
- Keep model workspace API and session behavior unchanged.
- Do not add or run tests for this integration; verify with a production build
  and `git diff --check`.

## Visual direction

Keep each workspace's existing visual system. Add restrained route links in the
existing studio header and model workspace top bar; do not redesign either page.
