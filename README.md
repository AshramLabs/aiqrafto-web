# Aiqrafto web

Angular 22 customer application for the Aiqrafto custom sculpture studio. The first workflow is the authenticated model workspace: upload a 3D source model, follow geometry processing, and inspect its generated GLB preview and geometry report.

## Requirements

- Node.js 24.11 or newer
- npm 11 or newer
- The Aiqrafto backend running at `http://localhost:3000`

## Local development

Install the frontend dependencies and start Angular:

```bash
npm ci
npm start
```

Open `http://localhost:4200`. The app uses `public/runtime-config.js` to set the API base URL. Its local default is `http://localhost:3000/api/v1`. Set the deployed API URL there before building or replace the file in the hosting pipeline. The backend must allow the exact frontend origin through `WEB_ORIGIN`; locally use `http://localhost:4200`.

Build the production application with:

```bash
npm run build
```

The authenticated routes (`/login`, `/register`, and `/models`) are client-rendered. This keeps cookie-backed customer data out of server-rendered output.

## Session and security

The browser uses the backend's HttpOnly session cookie and sends credentials with API requests. It reads a CSRF token from `GET /api/v1/auth/csrf`, sends the token in `X-CSRF-Token` for mutations, and fetches a fresh token after login or registration rotates the session. The token stays in memory; it is not written to local storage. The selected display language is stored separately as `aiqrafto-locale`.

## Model workspace

Customers can upload STL, OBJ, 3MF, STEP, or STP files. The browser creates file metadata with `POST /api/v1/files`, then uploads raw bytes with `PUT` to the returned `uploadUrl`. Upload progress is shown in the workspace. Client extension checks provide immediate feedback; the backend remains authoritative for signatures, file size, and upload state.

After upload, the workspace polls `GET /api/v1/files/:id/geometry` while the job is queued or processing. A completed job can show the report and load its owner-authorized GLB from `GET /api/v1/files/:id/preview`. Three.js provides orbit, pan, and zoom controls. The viewer fetches the preview with the authenticated HTTP client and disposes its scene resources when the selected model changes.

Geometry dimensions retain the units from the report. The backend currently reports units as unknown, so the interface does not label these values as millimetres. Geometry inspection does not confirm manufacturing feasibility.

The interface includes German and English copy. German is the initial locale; customers can change the language in the auth and workspace headers.
