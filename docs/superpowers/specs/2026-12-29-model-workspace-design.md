# Model Workspace Design

## Intent

Give customers one authenticated place to upload supported 3D source files, follow geometry processing, and inspect the server-generated preview and report. This is the first frontend vertical slice for the Angular application and uses the existing backend contracts.

## User experience

Routes are `/login`, `/register`, and `/models`. The model workspace has a restrained studio workbench layout: a file rail, a large central preview, and a geometry report panel. The empty state gives the customer one clear upload action. On narrow screens the file rail and report move below the preview. English and German are available, with German as the initial locale.

Customers can upload STL, OBJ, 3MF, and STEP files. The browser sends metadata to `POST /api/v1/files`, then streams raw bytes to the returned `uploadUrl` with `PUT`. Upload progress is visible. The server remains authoritative for signatures, file-size limits, and file status. Once the upload is ready, the client reads `GET /api/v1/files/:id/geometry` and polls while the job is queued or processing. A completed job displays its report and the private `GET /api/v1/files/:id/preview` GLB in a Three.js viewer. Failed, invalid, and not-evaluated results have distinct, plain-language states.

## Session and API boundary

The browser talks to the existing versioned REST API. All requests include credentials. `GET /auth/csrf` initializes a CSRF token held only in memory. Login and registration send the current token; both rotate the session, so the client fetches the new token afterward. Mutating file requests use the current token in `X-CSRF-Token`. `/auth/me` restores session state on reload. Protected workspace routes require an authenticated session.

Authenticated API calls run in the browser. The `/models` route uses client rendering so server prerendering never assumes or serializes a customer session. The viewer fetches the authorized GLB through `HttpClient`, creates an object URL for Three.js, and revokes it and disposes renderer resources when the model changes or the component is destroyed.

## Visual direction

Treat this as a model workbench for a sculpture studio, not a generic dashboard. Give the preview the largest uninterrupted area; keep file state and geometry measurements legible and subordinate. Use a cool mineral-paper surface, graphite text, and a restrained deep-green signal color. Use sentence case, no decorative all-caps labels, clear focus indicators, reduced-motion support, and short task-oriented copy. Do not add decorative metrics or fake manufacturing claims.

## Boundaries

This slice does not include public catalog browsing, configuration editing, scaling, quotations, manufacturing feasibility, admin review, or production workflow. Geometry dimensions remain labeled with the report's stated unit; `UNKNOWN` is never presented as millimetres. A geometry report is an inspection aid, not proof of manufacturability.

## Acceptance

- A customer can register or sign in, retain a secure session, and sign out.
- An authenticated customer can upload supported model files and see upload progress and processing states.
- A completed model can be inspected with orbit and zoom controls and its geometry report is visible.
- Invalid and failed processing are understandable and do not leave stale preview content.
- The workspace is usable on narrow screens and supports English and German.
