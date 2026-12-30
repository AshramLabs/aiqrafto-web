# AiqraftoWeb

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.5.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Local sculpture studio

Start Angular with `npm start -- --host 127.0.0.1 --port 4217` and open [Design Studio](http://127.0.0.1:4217). The viewer uses WebGL 2. The opening walnut knot is a built-in example. The provider menu switches between Qwen3 4B (default), Qwen3 1.7B and offline Mock AI. Reloading clears history.

### Ollama setup

With native Ollama, start its server and run `ollama pull qwen3:4b` and `ollama pull qwen3:1.7b`. Alternatively, run these once with Docker:

```sh
docker run -d --name aiqrafto-ollama -p 127.0.0.1:11434:11434 -v aiqrafto-ollama:/root/.ollama -e OLLAMA_NO_CLOUD=1 ollama/ollama
docker exec aiqrafto-ollama ollama pull qwen3:4b
docker exec aiqrafto-ollama ollama pull qwen3:1.7b
```

Use `docker stop aiqrafto-ollama` and `docker start aiqrafto-ollama` to stop and resume. The named volume retains the model. The studio calls the browser computer's loopback address directly. Keep the port local. No API key, NestJS process or hosted inference is required.

Try “A bronze rocket with a pointed nose, two side boosters and a round window”, then “Make it porcelain, keep the same rocket”. Inspect the silhouette from several angles, check whether parts meet, and compare the two versions in History. Try an organic subject such as an owl to expose limits in how the model places features.

### Compare local models

Open [Compare](http://127.0.0.1:4217/#compare) for six saved CPU runs. Switch subjects, rotate or zoom either model to move both cameras, and expand Parts to inspect the geometry choices. This view replays the original model output in `src/app/comparison-data.ts` without calling Ollama. Timings are Ollama total durations including any model loading. They exclude browser rendering. Each prompt started without a previous design. Both versions used the same schema and example, seed 42, temperature 0.2, five CPU threads, 4096 context tokens and a maximum 1800 generated tokens, with thinking disabled. This is a small qualitative comparison. System load and caching affect times.

### Provider and geometry limits

The Ollama provider sends the prompt and current scene to the local chat API with a JSON schema. The app validates the completed response, then displays its parts in order. The animation shows construction after inference. The model can combine up to 24 parts including ellipsoids, boxes, cones, cylinders, tori, curved tubes, tapered sweeps and organic surfaces. The last three use a spline with a varying cross-section. The optional profile contains bend, taper and twist in that order, each an integer from −100 to 100. Local Y runs from bottom to top before rotation. Try “A flower with a curved stem, swept petals and an organic bud”. It can miss details or change unrelated parts during edits. The renderer never runs generated code. STL exports are concept meshes in millimetres. Components may intersect or float and require review before machining.

Mock AI supports knot, spiral and loop keywords. A future Claude adapter can implement the same `DesignProvider` interface and call a NestJS endpoint that holds the API key. Validate scenes on the server as well as in the viewer.
