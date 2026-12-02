import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { test } from 'node:test';

// Substitute the same build-time environment object Vite supplies, and run
// the public content adapter with no network or live Sanity credentials.
const source = await readFile(new URL('../src/lib/content.ts', import.meta.url), 'utf8');
async function adapter(env, fetchImplementation) {
  const javascript = stripTypeScriptTypes(source.replace('import.meta.env', JSON.stringify(env)));
  return Function('fetch', 'process', `return (async () => {
    ${javascript.replace(/^export /gm, '')}
    return { getCases, getInsights, getHomepage, getServices };
  })()`)(fetchImplementation, { env: {} });
}

test('local examples are clearly labeled and absent in an empty production build', async () => {
  const dev = await adapter({ DEV: true });
  const examples = await dev.getCases();
  assert.equal(examples.length, 4);
  assert.ok(examples.every(item => item.demo && item.projectType !== 'Client work'));
  const production = await adapter({ DEV: false });
  assert.deepEqual(await production.getCases(), []);
  assert.deepEqual(await production.getInsights(), []);
});

test('public reads use published perspective and filter approved case studies and insights', async () => {
  const calls = [];
  const cms = await adapter({ SANITY_PROJECT_ID: 'project', SANITY_DATASET: 'test' }, async url => {
    calls.push(new URL(url));
    return Response.json({ result: [] });
  });
  await cms.getCases();
  await cms.getInsights();
  assert.equal(calls.length, 2);
  for (const url of calls) {
    assert.equal(url.searchParams.get('perspective'), 'published');
    assert.match(url.searchParams.get('query'), /approved\s*==\s*true/);
    assert.match(url.searchParams.get('query'), /publishedAt\s*<=\s*now\(\)/);
  }
});

test('upstream errors stop a content build', async () => {
  const cms = await adapter({ SANITY_PROJECT_ID: 'project', SANITY_DATASET: 'test' },
    async () => new Response(null, { status: 503 }));
  await assert.rejects(cms.getCases(), /503/);
});
