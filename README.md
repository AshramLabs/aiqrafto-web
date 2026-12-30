# Aiqrafto web

Angular 22 customer application for the Aiqrafto custom sculpture studio. The
Design Studio remains at `/`; the authenticated Model Workspace is available
at `/models`.

## Requirements and local development

- Node.js 24.11 or newer and npm 11 or newer
- Ollama for local AI generation in the Design Studio (optional; Mock AI works offline)
- The Aiqrafto backend at `http://localhost:3000` for account and model workflows

Install and start the web app:

```bash
npm ci
npm start
```

Open `http://localhost:4200`. The model workspace uses `public/runtime-config.js`
for the API base URL, which defaults to `http://localhost:3000/api/v1`. The
backend must allow the exact frontend origin through `WEB_ORIGIN`; locally use
`http://localhost:4200`.

Build the production application with:

```bash
npm run build
```

## GitHub Pages preview

After the Pages workflow is merged to `main`, it publishes the app at
<https://ashramlabs.github.io/aiqrafto-web/>. In the repository settings, open
**Settings → Pages** and set **Build and deployment → Source** to **GitHub
Actions**. The first deployment starts automatically after the workflow lands
on `main`; its status and URL appear under the `github-pages` environment.

The Design Studio's Mock AI works without a backend. To use the Ollama models
from the hosted page, Ollama on your own computer must allow the page's browser
origin. Set `OLLAMA_ORIGINS` to `https://ashramlabs.github.io` and restart
Ollama. On Linux with Ollama installed as a systemd service, run
`sudo systemctl edit ollama.service`, add this under `[Service]`, then run
`sudo systemctl daemon-reload && sudo systemctl restart ollama`:

```ini
[Service]
Environment="OLLAMA_ORIGINS=https://ashramlabs.github.io"
```

For Docker, pass the variable when starting the container (keep the existing
container name if you replace your current one):

```sh
docker run -d --name aiqrafto-ollama-pages -p 127.0.0.1:11434:11434 \
  -v aiqrafto-ollama:/root/.ollama -e OLLAMA_NO_CLOUD=1 \
  -e OLLAMA_ORIGINS=https://ashramlabs.github.io ollama/ollama
docker exec aiqrafto-ollama-pages ollama pull qwen3:4b
docker exec aiqrafto-ollama-pages ollama pull qwen3:1.7b
```

The origin is the GitHub Pages hostname only; it does not include
`/aiqrafto-web/`. Ollama still runs locally and the page sends generation
requests to `127.0.0.1:11434` on the computer viewing the site. Chrome may ask
for permission to let the page access an app running on your computer; allow it
to use Ollama. The authenticated Model Workspace also needs the backend running
locally and configured to allow the Pages origin.

## Design Studio

The Design Studio at `/` includes a built-in walnut knot example and a local
Ollama provider menu for Qwen3 4B, Qwen3 1.7B, and offline Mock AI. Reloading
clears version history. The viewer uses WebGL 2.

With native Ollama, start its server and run `ollama pull qwen3:4b` and
`ollama pull qwen3:1.7b`. Alternatively, start a local Ollama container:

```sh
docker run -d --name aiqrafto-ollama -p 127.0.0.1:11434:11434 -v aiqrafto-ollama:/root/.ollama -e OLLAMA_NO_CLOUD=1 ollama/ollama
docker exec aiqrafto-ollama ollama pull qwen3:4b
docker exec aiqrafto-ollama ollama pull qwen3:1.7b
```

Use `docker stop aiqrafto-ollama` and `docker start aiqrafto-ollama` to stop and
resume it. The named volume retains the models. The studio calls the browser
computer's local Ollama API; it requires no hosted inference or API key.

The provider validates generated JSON before displaying its parts. STL exports
are concept meshes in millimetres. Components may intersect or float and need
review before machining. Mock AI supports knot, spiral, and loop prompts.

## Customer Model Workspace

Customers can register at `/register`, sign in at `/login`, and upload STL,
OBJ, 3MF, STEP, or STP files at `/models`. The workspace shows upload status,
an interactive preview, and a geometry report. The backend geometry worker must
be running for processing and previews to finish. See the backend README for
local PostgreSQL, Redis, API, and worker setup.

The browser uses the backend's HttpOnly session cookie and sends credentials
with API requests. It reads a CSRF token from `GET /api/v1/auth/csrf`, sends the
token in `X-CSRF-Token` for mutations, and fetches a fresh token after login or
registration rotates the session. The token stays in memory; it is not written
to local storage. The selected display language is stored separately as
`aiqrafto-locale`.

For uploads, the browser creates file metadata with `POST /api/v1/files`, then
uploads raw bytes with `PUT` to the returned `uploadUrl`. The workspace polls
`GET /api/v1/files/:id/geometry` while the job is queued or processing. A
completed job can show the report and load its owner-authorized GLB from
`GET /api/v1/files/:id/preview`.

Geometry dimensions retain the units from the report. The backend currently
reports units as unknown, so the interface does not label these values as
millimetres. Geometry inspection does not confirm manufacturing feasibility.
The interface includes German and English copy; German is the initial locale.
