# Model Workspace Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement this plan task-by-task. Keep execution inline. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an authenticated Angular model workspace for uploading 3D files and inspecting geometry reports and GLB previews.

**Architecture:** Keep the existing standalone Angular app and add focused API, session, model-workspace, viewer, and localization boundaries. Browser requests use the backend's cookie session and CSRF contract; the protected route is client-rendered.

**Tech Stack:** Angular 22.2, strict TypeScript, signals, Angular `HttpClient`, Three.js `GLTFLoader` and `OrbitControls`, SCSS.

**Spec:** `docs/superpowers/specs/2026-12-29-model-workspace-design.md`

## Global Constraints

- Send API requests with browser credentials; keep the CSRF token in memory only.
- Refresh the CSRF token after login or registration rotates the session.
- Keep authenticated model routes client-rendered; do not prerender customer data.
- Accept STL, OBJ, 3MF, and STEP in the UI while leaving content validation and size enforcement to the backend.
- Display geometry units exactly as reported; never silently convert `UNKNOWN` to millimetres.
- Geometry reports do not establish manufacturing feasibility.
- Preserve the user's uncommitted `analytics: false` setting in the original checkout; it is not part of this feature branch.

## Review Focus

- Expired or missing sessions return the customer to sign-in without a redirect loop.
- A CSRF rotation after authentication is used for the next file mutation.
- Large uploads show progress and surface server rejection without exposing internal paths.
- A queued, processing, failed, invalid, or not-evaluated geometry result renders without showing an old model preview.
- Preview requests include the session cookie and the viewer disposes resources and object URLs on selection change and teardown.
- The server-rendered app does not fetch or expose authenticated customer state.

---

### Task 1: Add API configuration, session state, and localization foundations

**Files:**

- Create `src/app/core/api/api.config.ts`.
- Create `src/app/core/i18n/locale.store.ts` and `src/app/core/i18n/messages.ts`.
- Create `src/app/core/session/session.store.ts`, `src/app/core/session/csrf.interceptor.ts`, and `src/app/core/session/auth.guard.ts`.
- Modify `src/app/app.config.ts`, `src/app/app.routes.ts`, and `src/app/app.routes.server.ts`.
- Modify `src/app/app.spec.ts` to replace the generated Angular title assertion with a router-shell assertion.

**Interfaces:**

- `SessionStore` exposes a readonly signal with `unknown`, `anonymous`, or `authenticated` state plus the current public user.
- `SessionStore.initialize()`, `login(email, password)`, `register(email, password)`, and `logout()` use `/api/v1/auth/{csrf,me,login,register,logout}`.
- `LocaleStore` exposes `en` or `de` and a typed `text(key)` lookup. Default to German.
- `AuthGuard` waits for session initialization and redirects anonymous users to `/login`.

- [ ] Configure the API base URL and a credentialed `HttpClient` interceptor that attaches the in-memory CSRF token to non-read requests.
- [ ] Implement session initialization and token refresh after login or registration; clear state on logout and 401.
- [ ] Add typed German and English message records for authentication, upload, processing, report, and viewer states.
- [ ] Add `/login`, `/register`, and guarded `/models` route definitions; set `/models` to client render mode.
- [ ] Check that route config compiles and the existing SSR route configuration remains valid with `npm run build`.
- [ ] Update the existing root spec to provide a router and assert that the shell renders its outlet.

### Task 2: Implement sign-in and registration screens

**Files:**

- Create `src/app/features/auth/auth-page.ts`, `auth-page.html`, and `auth-page.scss`.
- Modify `src/app/app.html`, `src/app/app.scss`, and `src/styles.scss` for the shared studio shell and tokens.

**Interfaces:**

- Auth pages call `SessionStore.login` or `SessionStore.register`; successful authentication navigates to `/models`.
- A language control switches the active locale without losing the form state.

- [ ] Replace the Angular starter screen with the Aiqrafto studio shell and responsive auth layout.
- [ ] Add typed, accessible email/password forms with inline validation and pending/error states.
- [ ] Use sentence-case German and English copy from `LocaleStore`; do not hardcode a second set of strings in templates.
- [ ] Check that form focus, validation, and navigation work at desktop and mobile widths.

### Task 3: Add model file listing and upload flow

**Files:**

- Create `src/app/features/models/model.types.ts` and `models.api.ts`.
- Create `src/app/features/models/model-upload.ts`, `.html`, and `.scss`.

**Interfaces:**

- `ModelsApi.list(page, pageSize)` calls `GET /api/v1/files` and filters records to `MODEL_SOURCE`.
- `ModelsApi.createUpload(file)` calls `POST /api/v1/files` with `purpose: 'MODEL_SOURCE'`, a normalized media type, original filename, and byte size.
- `ModelsApi.uploadContent(uploadUrl, file)` streams raw bytes to the returned URL and reports progress events.

- [ ] Map `.stl`, `.obj`, `.3mf`, `.step`, and `.stp` to the backend media types and reject other extensions in the picker with an actionable message.
- [ ] Implement create-then-upload requests with the current CSRF token, credentialed requests, and progress reporting.
- [ ] Refresh the file list when upload completes; show upload errors without losing other listed models.
- [ ] Check browser request configuration and error handling against the backend's two-step upload contract.

### Task 4: Build the model workbench and geometry lifecycle

**Files:**

- Create `src/app/features/models/model-workspace-page.ts`, `.html`, and `.scss`.
- Create `src/app/features/models/geometry.types.ts` and `geometry.api.ts`.

**Interfaces:**

- `GeometryApi.get(fileId)` calls `GET /api/v1/files/:id/geometry`.
- `ModelWorkspacePage` lists owned model files, selects one file, and polls geometry while status is `QUEUED` or `PROCESSING`.
- Terminal geometry statuses stop polling and determine whether the report or an error state is shown.

- [ ] Build the responsive file rail, selected-model header, preview region, and report panel.
- [ ] Show upload status separately from geometry status and use bounded backoff while a job is active.
- [ ] Render report dimensions, units, mesh counts, warnings, and processing failures from the API response.
- [ ] Clear the old preview immediately when selection changes or a selected model becomes unavailable.
- [ ] Check all empty, loading, active, invalid, failed, and not-evaluated states in both locales.

### Task 5: Add the authenticated GLB preview viewer

**Files:**

- Modify `package.json` and `package-lock.json` to add Three.js.
- Modify `angular.json` to set the component style budget to 11kB warning and 12kB error; the workbench component stylesheet is about 10.8kB.
- Create `src/app/features/models/model-viewer.ts`, `.html`, and `.scss`.
- Modify `src/app/features/models/model-workspace-page.ts` and its template to connect the viewer.

**Interfaces:**

- `ModelViewerComponent` accepts `fileId` and a `previewAvailable` state; it loads `/api/v1/files/:id/preview` as an authenticated binary response.
- The viewer supports orbit and zoom and emits a clear load failure state.

- [ ] Load the authorized GLB using `GLTFLoader` and `OrbitControls` after geometry succeeds.
- [ ] Fit the camera to the loaded scene and resize the renderer with the container.
- [ ] Revoke object URLs and dispose of scene materials, geometries, controls, and renderer on reload and teardown.
- [ ] Respect reduced motion, provide keyboard-operable controls, and keep a textual report available when WebGL is unavailable.
- [ ] Check the production Angular build with `npm run build`.

### Task 6: Document local frontend integration

**Files:**

- Modify `README.md`.

- [ ] Document Node/npm requirements, `npm start`, the API base URL, required backend `WEB_ORIGIN`, and the session/upload/preview flow.
- [ ] Document that local file size and extension checks are user feedback while backend validation is authoritative.
- [ ] Run `npm run build` and inspect the final diff for accidental changes to generated starter or user configuration.
