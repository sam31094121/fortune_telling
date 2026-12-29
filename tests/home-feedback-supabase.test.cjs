const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function load(file, client) {
  const cache = load.cache || (load.cache = new Map());
  const cacheKey = file + '::' + (client ? 'client' : 'none');
  if (cache.has(cacheKey) && file !== 'lib/home-trust/feedback/feedback.repository.ts' && file !== 'lib/home-trust/feedback/feedback.service.ts' && file !== 'app/api/home-trust/feedback/route.ts') {
    return cache.get(cacheKey);
  }

  const mod = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;

  vm.runInNewContext(source, {
    module: mod,
    exports: mod.exports,
    URL,
    Request,
    Response,
    Headers,
    console,
    Date,
    Math,
    require(id) {
      if (id === 'server-only') return {};
      if (id === 'next/server') return require('next/server');
      if (id === '@/lib/visitor-counter') return { getVisitorSupabaseClient: () => client };
      if (id === '@/lib/home-trust/feedback/feedback.types' || id === './feedback.types') {
        return load('lib/home-trust/feedback/feedback.types.ts', client);
      }
      if (id === '@/lib/home-trust/feedback/feedback.service') {
        return load('lib/home-trust/feedback/feedback.service.ts', client);
      }
      if (id === './feedback.repository') {
        return load('lib/home-trust/feedback/feedback.repository.ts', client);
      }
      return require(id);
    },
  });

  cache.set(cacheKey, mod.exports);
  return mod.exports;
}

function createMemoryClient(options = {}) {
  const rows = new Map();
  const calls = [];
  const client = {
    rows,
    calls,
    from(table) {
      calls.push({ op: 'from', table });
      const state = { table, filters: {} };
      const builder = {
        select(columns) {
          calls.push({ op: 'select', table, columns });
          return builder;
        },
        upsert(row, upsertOptions) {
          calls.push({ op: 'upsert', table, row, upsertOptions });
          if (options.upsertError) return Promise.resolve({ data: null, error: options.upsertError });
          if (options.throwOnUpsert) return Promise.reject(options.throwOnUpsert);
          if (upsertOptions?.ignoreDuplicates && rows.has(row.id)) {
            return Promise.resolve({ data: null, error: null });
          }
          if (rows.has(row.id) && !upsertOptions?.ignoreDuplicates) {
            return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } });
          }
          rows.set(row.id, { ...row, created_at: row.created_at || '2026-12-29T00:00:00.000Z' });
          return Promise.resolve({ data: null, error: null });
        },
        insert(row) {
          calls.push({ op: 'insert', table, row });
          if (rows.has(row.id)) {
            return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } });
          }
          rows.set(row.id, { ...row });
          return Promise.resolve({ data: null, error: null });
        },
        update(values) {
          calls.push({ op: 'update', table, values });
          return builder;
        },
        eq(column, value) {
          state.filters[column] = value;
          const existing = rows.get(value);
          if (existing) rows.set(value, { ...existing, ...builder._pendingUpdate });
          return Promise.resolve({ data: null, error: options.updateError || null });
        },
      };
      return builder;
    },
  };
  return client;
}

function jsonRequest(body) {
  return new Request('http://localhost/api/home-trust/feedback', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('migration keeps home_feedback private, idempotent, and lean', () => {
  const sql = fs.readFileSync('supabase/migrations/20261229050000_create_home_feedback.sql', 'utf8');
  assert.match(sql, /create table if not exists public\.home_feedback/);
  assert.match(sql, /id text primary key/);
  assert.match(sql, /vote text not null/);
  assert.match(sql, /message text not null default ''/);
  assert.match(sql, /category text/);
  assert.match(sql, /status text not null default 'NEW'/);
  assert.match(sql, /device_type text/);
  assert.match(sql, /allow_contact boolean not null default false/);
  assert.match(sql, /created_at timestamptz not null default now\(\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.home_feedback from public, anon, authenticated/);
  assert.match(sql, /grant select, insert, update on public\.home_feedback to service_role/);
  assert.doesNotMatch(sql, /create policy/i);
  assert.doesNotMatch(sql, /create index/i);
});

test('frontend keeps local feedback when API returns 202 with success false, then retries later', () => {
  const form = fs.readFileSync('app/components/home-trust/FeedbackForm.tsx', 'utf8');
  const hook = fs.readFileSync('components/useHomeTrust.ts', 'utf8');
  assert.match(form, /if \(response\.ok && data\?\.success\)/);
  assert.match(form, /keepLocally\(\)/);
  assert.match(form, /saveHomeTrustLocalFeedback/);
  assert.match(hook, /if \(!response\.ok \|\| !data\?\.success\) return;/);
  assert.match(hook, /removeHomeTrustLocalFeedback\(storage, item\.clientId\)/);
  assert.match(hook, /clientId: item\.clientId/);
});

test('missing table or database error returns 202 and success false', async () => {
  const missingTable = createMemoryClient({
    upsertError: { code: 'PGRST205', message: "Could not find the table 'public.home_feedback' in the schema cache" },
  });
  const api = load('app/api/home-trust/feedback/route.ts', missingTable);
  const response = await api.POST(jsonRequest({
    vote: 'DISAGREE',
    message: '希望手機更好按',
    clientId: 'feedback-missing-table',
  }));
  const body = await response.json();
  assert.equal(response.status, 202);
  assert.equal(body.success, false);
  assert.equal(missingTable.rows.size, 0);

  const undefinedTable = createMemoryClient({
    upsertError: { code: '42P01', message: 'relation "public.home_feedback" does not exist' },
  });
  const apiMissing = load('app/api/home-trust/feedback/route.ts', undefinedTable);
  const missingResponse = await apiMissing.POST(jsonRequest({
    vote: 'AGREE',
    message: '畫面清楚',
    clientId: 'feedback-42p01',
  }));
  const missingBody = await missingResponse.json();
  assert.equal(missingResponse.status, 202);
  assert.equal(missingBody.success, false);

  const disconnected = createMemoryClient({
    throwOnUpsert: new Error('fetch failed'),
  });
  const apiDown = load('app/api/home-trust/feedback/route.ts', disconnected);
  const downResponse = await apiDown.POST(jsonRequest({
    vote: 'AGREE',
    message: '內容清楚',
    clientId: 'feedback-down',
  }));
  const downBody = await downResponse.json();
  assert.equal(downResponse.status, 202);
  assert.equal(downBody.success, false);

  const apiUnconfigured = load('app/api/home-trust/feedback/route.ts', null);
  const unconfigured = await apiUnconfigured.POST(jsonRequest({
    vote: 'AGREE',
    message: '謝謝',
    clientId: 'feedback-no-env',
  }));
  const unconfiguredBody = await unconfigured.json();
  assert.equal(unconfigured.status, 202);
  assert.equal(unconfiguredBody.success, false);
});

test('existing table stores feedback once even if the same id is sent twice', async () => {
  const client = createMemoryClient();
  const api = load('app/api/home-trust/feedback/route.ts', client);
  const payload = {
    vote: 'DISAGREE',
    message: '希望按鈕再大一點',
    category: '操作不好用',
    deviceType: 'mobile',
    clientId: 'same-feedback-id-01',
  };

  const first = await api.POST(jsonRequest(payload));
  const firstBody = await first.json();
  assert.equal(first.status, 200);
  assert.equal(firstBody.success, true);
  assert.equal(firstBody.feedbackId, 'same-feedback-id-01');

  const second = await api.POST(jsonRequest(payload));
  const secondBody = await second.json();
  assert.equal(second.status, 200);
  assert.equal(secondBody.success, true);
  assert.equal(secondBody.feedbackId, 'same-feedback-id-01');

  assert.equal(client.rows.size, 1);
  assert.equal(client.rows.get('same-feedback-id-01').message, '希望按鈕再大一點');
  const upserts = client.calls.filter(call => call.op === 'upsert');
  assert.equal(upserts.length, 2);
  assert.equal(upserts[0].upsertOptions.onConflict, 'id');
  assert.equal(upserts[0].upsertOptions.ignoreDuplicates, true);
  assert.equal(client.calls.filter(call => call.op === 'select').length, 0);
});

test('duplicate key 23505 is treated as already saved', async () => {
  const client = createMemoryClient({
    upsertError: { code: '23505', message: 'duplicate key value violates unique constraint "home_feedback_pkey"' },
  });
  const repo = load('lib/home-trust/feedback/feedback.repository.ts', client);
  const result = await repo.saveFeedback({
    vote: 'AGREE',
    message: '很好用',
    clientId: 'dup-feedback-id',
  });
  assert.equal(result.success, true);
  assert.equal(result.feedbackId, 'dup-feedback-id');
});
