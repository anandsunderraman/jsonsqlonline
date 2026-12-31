# jsonsqlonline
Querying JSON Objects online
http://anandsunderraman.github.io/jsonsqlonline
This is an online tool to query json objects.

## Table of contents

- [Contribution Guide](#contribution-guide)
- [Software factory (local CLI)](#software-factory-local-cli)

For more details and screenshots on how to use this tool please read my blog http://jsonsqlonline.blogspot.com/2015/06/querying-json-objects-using-sqlish.html

Queries could look like:

1. Simple select query looks like

   ````
   select <key1>, <key2>, ..... <keyn> 
   from <json>
   ````
   Where key1, key2, .... keyn are keys in the json object

2. The json object could also be nested, which means the following query is also valid

   ````
   select <key1>, <key2>, ..... <keyn> 
   from <path.to.nested.json>
   ````
   Where key1, key2, .... keyn are keys in the json object located @ path.to.nested.json

TODO:

* Report issues on github
* Autocomplete using JSON schema
* Add further GitHub Actions quality gates


## Contribution Guide

This is a simple web app running on angular 1 and bootstrap

1. Fork the repo
2. Clone the repo
3. Paste the code into any simple web server
   ```
   python3 -m http.server
   ```
4. Open index.html and you are all set !!
5. View current unit tests at
   ```
   http://localhost:8000/lib/tests/jsTestRunner.html
   ```

Automated unit tests run in GitHub Actions for every pull request. To run them locally, install the test dependencies and Chromium once, then run:
   ```
   npm ci
   npx playwright install chromium
   npm test
   ```
Run one spec by passing a Jasmine filter:
   ```
   npm test -- --spec jsonSqlLib
   ```

## Software factory (local CLI)

The software factory is started manually from the repository, not by a GitHub Actions issue event. It requires `gh`, Git, Node.js/npm, Copilot CLI, issue write access, and push access; authenticate with `gh` and `copilot login` before running it. The `software-factory` label must exist in the repository. Only `anandsunderraman` should apply it; GitHub cannot restrict assignment of one label to a single account, so the script removes unauthorized assignments when it scans those issues.

Use the issue form to provide a problem description, expected behavior, acceptance criteria, and relevant context. The script processes one open issue per run and rechecks authorization and completeness before invoking Copilot:

```sh
npm run software-factory -- --issue 123
# Or interactively choose one ready issue:
npm run software-factory
```

Copilot runs interactively in an isolated worktree on `software-factory/issue-<number>` (for example, `software-factory/issue-123`). Review tool requests and type `/exit` when the implementation is ready for validation. The wrapper runs `npm test`, commits and pushes the branch, opens a pull request, and posts Copilot usage metrics and the outcome to the issue. It never merges automatically. Failed Copilot, test, or publication runs keep their worktree for inspection. See [`software-factory.md`](software-factory.md) for the factory's durable process instructions.

Run the local factory-script tests with:

```sh
npm run test:software-factory
```
