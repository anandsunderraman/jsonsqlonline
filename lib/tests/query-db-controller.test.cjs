// Run with Node.js 18+: node --test lib/tests/query-db-controller.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function plain(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function setupQueryController(data, options = {}) {
  const controllers = {};
  const factories = {};
  const selectedNodes = options.selectedNodes || [];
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
    $: () => ({
      treeview(method) {
        if (method === 'getSelected') {
          return selectedNodes;
        }
      }
    }),
    console
  });
  for (const name of ['uscore.js', 'esprima.js', 'jsonsql.js', 'app-support.js', 'query-db-controller.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), context);
  }
  const appContext = factories.appContext();
  appContext.setJsonDB(data);
  const scope = {};
  controllers.QueryDBCtrl(scope, { path() {} }, appContext, () => {});
  return { scope };
}

const sampleData = {
  users: [
    { id: 1, name: 'Alice', profile: { role: 'admin' } },
    { id: 2, name: 'Bob', profile: { role: 'editor' } }
  ],
  orders: [
    { orderId: 101, total: 42 },
    { orderId: 102, total: 99 }
  ],
  emptyList: []
};

test('populates columnSuggestions on initial load for the default table', () => {
  const { scope } = setupQueryController(sampleData);

  assert.equal(scope.table, 'users');
  assert.deepEqual(plain(scope.columns), ['id', 'name', 'profile']);
  assert.deepEqual(
    plain(scope.columnSuggestions).sort(),
    ['id', 'name', 'profile', 'profile.role'].sort()
  );
});

test('running a WHERE clause preserves the selected columns', () => {
  const { scope } = setupQueryController(sampleData);
  scope.columns = ['name'];
  scope.whereClause = 'this.id === 2';
  scope.queryDB();
  assert.deepEqual(plain(scope.columns), ['name']);
  assert.deepEqual(plain(scope.queryResult), [{ name: 'Bob' }]);
});

test('examples fill WHERE without submitting and follow the current table', () => {
  const { scope } = setupQueryController(sampleData);
  assert.ok(scope.whereExamples.includes('this.name === "Alice"'));
  scope.useWhereExample('this.name === "Alice"');
  assert.equal(scope.queryResult.length, 2);
  scope.queryDB();
  assert.equal(scope.queryResult.length, 1);
  scope.onTableSelect('orders');
  assert.equal(scope.whereClause, '');
  assert.ok(scope.whereExamples.includes('this.total >= 42'));
  scope.useWhereExample('this.total >= 42');
  scope.whereClause = 'this.total >= 50';
  scope.table = 'emptyList';
  scope.onTableChange();
  assert.deepEqual(plain(scope.whereExamples), []);
  assert.equal(scope.queryResult, undefined);
  assert.equal(scope.whereClause, 'this.total >= 50');
});

test('skips WHERE examples when the document has no queryable tables', () => {
  const { scope } = setupQueryController({ count: 2 });
  assert.deepEqual(plain(scope.whereExamples), []);
  assert.equal(scope.queryResult, undefined);
});

test('onTableSelect clears previous columns/input and loads columns, suggestions, and results for the new table', () => {
  const { scope } = setupQueryController(sampleData);
  scope.columnInput = 'prof';

  scope.onTableSelect('orders');

  assert.equal(scope.table, 'orders');
  assert.equal(scope.columnInput, '');
  assert.deepEqual(plain(scope.columns), ['orderId', 'total']);
  assert.deepEqual(plain(scope.columnSuggestions).sort(), ['orderId', 'total'].sort());
  assert.deepEqual(plain(scope.queryResult), [
    { orderId: 101, total: 42 },
    { orderId: 102, total: 99 }
  ]);
});

test('populateFrom switches tables and refreshes columns and suggestions', () => {
  const { scope } = setupQueryController(sampleData, {
    selectedNodes: [{ jsonPath: 'orders' }]
  });
  scope.columnInput = 'nam';

  scope.populateFrom();

  assert.equal(scope.table, 'orders');
  assert.equal(scope.columnInput, '');
  assert.deepEqual(plain(scope.columns), ['orderId', 'total']);
  assert.deepEqual(plain(scope.columnSuggestions).sort(), ['orderId', 'total'].sort());
  assert.equal(scope.queryResult.length, 2);
});

test('clearAllColumns clears selected columns, input, and results without re-querying all columns back', () => {
  const { scope } = setupQueryController(sampleData);
  scope.columnInput = 'id';

  scope.clearAllColumns();

  assert.deepEqual(plain(scope.columns), []);
  assert.equal(scope.columnInput, '');
  assert.equal(scope.queryResult, undefined);
});

test('handles empty query results without throwing when removing the last column or selecting an empty table', () => {
  const { scope } = setupQueryController(sampleData);

  // Remove all columns one by one; removing the last triggers queryTable() with [].
  assert.doesNotThrow(() => {
    while (scope.columns.length > 0) {
      scope.removeColumn(0);
    }
  });
  assert.deepEqual(plain(scope.columns), []);
  assert.deepEqual(plain(scope.queryResult), []);

  // Selecting an empty array table also produces [] without throwing.
  assert.doesNotThrow(() => {
    scope.onTableSelect('emptyList');
  });
  assert.equal(scope.table, 'emptyList');
  assert.deepEqual(plain(scope.columns), []);
  assert.deepEqual(plain(scope.queryResult), []);
});
