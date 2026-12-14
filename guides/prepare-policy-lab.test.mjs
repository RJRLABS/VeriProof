import assert from 'node:assert/strict';
import { test } from 'node:test';

test('only the review case carries the active approval profile and bound payment facts', async t => {
  const sessions = ['a', 'b'].map(char => 'vps_' + char.repeat(32));
  const original = process.argv;
  const env = process.env;
  t.after(() => { process.argv = original; process.env = env; });
  process.argv = ['node', 'prepare-policy-lab.mjs', ...sessions];
  process.env = { VERIPROOF_API_KEY: 'test.function-fixture.app-fixture' };
  const output = [];
  t.mock.method(console, 'log', value => { if (value) output.push(value); });
  const lookup = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://ingest.veriproof.app/v1/human-interaction-profiles/active/fictional-payment-review');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(options.headers, { 'X-API-Key': 'app-fixture', 'x-functions-key': 'function-fixture' });
    return Response.json({
      profileKey: 'fictional-payment-review', state: 'active', version: 2, digest: 'a'.repeat(64),
      fields: [], editablePaths: [], permittedOutcomes: ['approved', 'rejected'], resumeMode: 'continue_original',
    });
  });
  await import('./prepare-policy-lab.mjs');
  assert.equal(lookup.mock.callCount(), 1);
  assert.doesNotMatch(output.join(''), /fixture/);
  const bodies = output.map(text => JSON.parse(text));
  assert.deepEqual(bodies.map(body => body.sessionId), sessions);
  assert.equal(bodies[0].humanReviewContext, undefined);
  const review = bodies[1].humanReviewContext.interactionRequest;
  assert.equal(review.profileVersion, 2);
  assert.equal(review.contextProjection.facts[0].value.value, bodies[1].snapshot.facts.payment_amount);
  // Independently calculated with the Python SDK for the fixed 140-unit example.
  assert.equal(review.protectedPayloadDigest, 'bd90facfd2ac9c7825c8e06c677e0404e11a6b0d25c8212cb02f4b1e5d09a6a8');
  assert.equal(review.contextProjection.contextDigest, '30a1892531c8cb97a5aacd03a3a68b55d795205a05f050dbc00a9000703e6e04');
});
