# Repository guidance

## Build and run

This is a static AngularJS 1.3 application. There is no package manifest, build step, task runner, linter, or CI workflow.

Run the app from the repository root:

```sh
python3 -m http.server
```

Then open `http://localhost:8000/index.html`. The page loads AngularJS and Bootstrap dependencies from CDNs, so the browser needs network access for the full UI.

## Tests

Tests use the vendored browser Jasmine 2.2 runner with Playwright for headless CI execution. Install dependencies and the Chromium browser once:

```text
npm ci
npx playwright install chromium
```

Run the full suite:

```sh
npm test
```

Run one spec using Jasmine's `spec` filter:

```sh
npm test -- --spec jsonSqlLib
npm test -- --spec "query invalid column"
```

The runner serves the repository locally and exits unsuccessfully if Jasmine reports failures or does not run any specs. The browser page remains available for interactive use at `http://localhost:8000/lib/tests/jsTestRunner.html` when started with the static server. The test runner loads `lib/uscore.js`, `lib/jsonsql.js`, and specs under `lib/tests/spec/`; UI-dependent changes also need manual browser verification.

## Architecture

- `index.html` is the entry point and defines script and stylesheet loading order.
- `lib/app.js` configures the Angular routes (`createDB`, `queryDB`, `docs`) and default navigation.
- `lib/controllers.js` contains controllers, directives, and the `appContext` singleton that shares the parsed JSON database and generated schema between views.
- `partials/` contains route templates. The create view parses input and initializes context; the query view presents the JSON tree, query form, results, and exports.
- `lib/jsonsql.js` contains the UI-independent query engine and `jsonUtils` helpers. `jsonsql` resolves dot-separated paths, validates columns, applies WHERE functions, and returns result rows as an array.
- `twitter_status.json` supplies the example document loaded by the create and docs views.
- `lib/tests/jsTestRunner.html` and `lib/tests/spec/` contain browser-run Jasmine specs.

The app runs entirely in the browser. JSON is held in `appContext`; there is no backend or persistence layer.

## Repository conventions

- Follow the existing global-script and AngularJS 1 style. The project does not use modules, package imports, transpilation, or TypeScript.
- Implement query behavior in `lib/jsonsql.js` and schema/tree behavior in its `jsonUtils` object. Keep controller changes focused on Angular state and UI wiring.
- JSON paths use case-sensitive dot notation, such as `country.0.dignitaries.president`; numeric path segments address array elements.
- Nested SELECT paths are relative to the object selected by FROM. Result keys for nested paths use `->` as the separator (for example, `cities->metros`).
- Arrays and objects are queryable tables. Root-array input is wrapped as `{ dataArray: [...] }` by the create controller.
- WHERE clauses are JavaScript expressions evaluated with `this` bound to the current row. Esprima checks syntax, but `getWhereClauseFn` executes the expression using `new Function`; treat clauses as trusted/local input unless execution behavior is restricted.
- JSON Schema is inferred by `jsonUtils.generateJsonSchema` and drives FROM/column suggestions and default query columns. Array item schemas are merged to accommodate differing row shapes.
- JSON export removes Angular's `$$hashKey`. CSV and JSON download behavior are both implemented in `QueryDBCtrl`.
- Add core query/schema tests in `lib/tests/spec/jsonsql.spec.js` or `lib/tests/spec/jsonUtils.spec.js`. Specs run in a browser and use global `jsonsql` and `jsonUtils`.
