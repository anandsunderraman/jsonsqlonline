// Run with Node.js 18+: node --test lib/tests/download.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function setupQuery(data) {
  const controllers = {};
  const factories = {};
  const downloads = [];
  const module = {
    controller(name, definition) {
      controllers[name] = definition[definition.length - 1];
    },
    factory(name, factory) {
      factories[name] = factory;
    },
    directive() {}
  };
  const context = vm.createContext({
    angular: {
      module: () => module,
      isUndefined: value => value === undefined
    },
    $: () => ({ treeview() {} }),
    document: {
      createElement(tag) {
        assert.equal(tag, 'a');
        return { click() { downloads.push(this); } };
      }
    },
    console
  });
  for (const name of ['uscore.js', 'esprima.js', 'jsonsql.js', 'app-support.js', 'query-db-controller.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), context);
  }
  const appContext = factories.appContext();
  appContext.setJsonDB(data);
  const scope = {};
  controllers.QueryDBCtrl(scope, {}, appContext, () => {});
  return { scope, downloads };
}

const column = 'his&#039; score';
const value = '雪 #1? 100%';

test('download includes just the rows selected by a WHERE example', async () => {
  const { scope, downloads } = setupQuery({ data: [{ name: 'Tea' }, { name: 'Milk' }] });
  scope.useWhereExample(scope.whereExamples[0]);
  scope.queryDB();
  scope.jsonFile();
  const response = await fetch(downloads[0].href);
  assert.deepEqual(await response.json(), [{ name: 'Tea' }]);
});

test('CSV download preserves a hash in a column name and value', async () => {
  const { scope, downloads } = setupQuery({ data: [{ [column]: value }] });
  scope.csvFile();
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, 'csvFile.csv');
  const response = await fetch(downloads[0].href);
  assert.equal(await response.text(), column + '\n' + value + '\n');
});

test('JSON download preserves the same literal keys and values', async () => {
  const data = [{ [column]: value }];
  const { scope, downloads } = setupQuery({ data });
  scope.jsonFile();
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, 'jsonFile.json');
  const response = await fetch(downloads[0].href);
  assert.deepEqual(await response.json(), data);
});
