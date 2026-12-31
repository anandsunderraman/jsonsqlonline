'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const {
  collectUsageMetrics,
  extractProcessInstructions,
  getBranchName,
  getCurrentLabelEvent,
  getMissingSections,
  hasFactoryLabel,
  isAuthorizedCurrentLabel,
  parseArguments,
  parseJsonLines
} = require('./software-factory');

const completeBody = [
  '### Problem description',
  'The current behavior is incorrect.',
  '',
  '### Expected behavior',
  'The tool should produce the expected result.',
  '',
  '### Acceptance criteria',
  '- The behavior is covered by a test.',
  '',
  '### Relevant context',
  'The related implementation is in `lib/jsonsql.js`.'
].join('\n');

test('requires non-empty content in all four factory issue sections', () => {
  assert.deepEqual(getMissingSections(completeBody), []);
  const emptyContext = completeBody.replace(
    'The related implementation is in `lib/jsonsql.js`.',
    '<!-- optional -->'
  );
  assert.deepEqual(getMissingSections(emptyContext), ['Relevant context']);
});

test('matches only the exact software-factory label', () => {
  assert.equal(hasFactoryLabel({ labels: [{ name: 'software-factory' }] }), true);
  assert.equal(hasFactoryLabel({ labels: [{ name: 'Software-Factory' }] }), false);
  assert.equal(hasFactoryLabel({ labels: [{ name: 'software-factory-help' }] }), false);
});

test('uses the latest add/remove event when verifying the labeler', () => {
  const issue = { labels: [{ name: 'software-factory' }] };
  const events = [
    { event: 'labeled', label: { name: 'software-factory' }, actor: { login: 'anandsunderraman' }, id: 1, created_at: '2025-01-01T10:00:00Z' },
    { event: 'unlabeled', label: { name: 'software-factory' }, actor: { login: 'another-user' }, id: 2, created_at: '2025-01-01T11:00:00Z' },
    { event: 'labeled', label: { name: 'software-factory' }, actor: { login: 'anandsunderraman' }, id: 3, created_at: '2025-01-01T12:00:00Z' }
  ];

  assert.equal(getCurrentLabelEvent(events).id, 3);
  assert.equal(isAuthorizedCurrentLabel(issue, events), true);
  assert.equal(isAuthorizedCurrentLabel(issue, events.slice(0, 2)), false);
});

test('rejects a current label event added by anyone other than the configured owner', () => {
  const issue = { labels: [{ name: 'software-factory' }] };
  const events = [{
    event: 'labeled',
    label: { name: 'software-factory' },
    actor: { login: 'another-user' },
    created_at: '2025-01-01T10:00:00Z'
  }];

  assert.equal(isAuthorizedCurrentLabel(issue, events), false);
});

test('uses one stable branch name per issue number', () => {
  assert.equal(getBranchName(42), 'software-factory/issue-42');
  assert.throws(() => getBranchName(0), /positive integer/);
});

test('extracts only the canonical process section', () => {
  const markdown = [
    '# Readiness notes',
    'Not part of the execution contract.',
    '',
    '## Software Factory Process',
    'Use a separate issue worktree.',
    '',
    '## Other notes',
    'Do not include this section.'
  ].join('\n');

  assert.equal(extractProcessInstructions(markdown), 'Use a separate issue worktree.');
  assert.throws(() => extractProcessInstructions('# Missing'), /must contain/);
});

test('keeps the canonical process section available to future factory runs', () => {
  const document = fs.readFileSync(path.join(__dirname, '..', 'software-factory.md'), 'utf8');
  assert.match(extractProcessInstructions(document), /software-factory\/issue-<number>/);
  assert.match(extractProcessInstructions(document), /human review/);
});

test('summarizes metric counters from the Copilot usage JSON', () => {
  assert.deepEqual(collectUsageMetrics({
    models: {
      copilot: {
        aiCredits: 1.5,
        inputTokens: 200,
        outputTokens: 40
      }
    },
    metadata: { modelName: 'copilot' }
  }), [
    'models.copilot.aiCredits: 1.5',
    'models.copilot.inputTokens: 200',
    'models.copilot.outputTokens: 40'
  ]);
});

test('parses JSON-lines output and CLI arguments', () => {
  assert.deepEqual(parseJsonLines('{"id":1}\n{"id":2}\n'), [{ id: 1 }, { id: 2 }]);
  assert.deepEqual(parseArguments(['--issue', '42']), { issueNumber: 42 });
  assert.deepEqual(parseArguments(['--help']), { help: true });
  assert.throws(() => parseArguments(['--issue', 'not-a-number']), /Usage:/);
});
