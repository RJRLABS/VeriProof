import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

const { gatewayMcp: fixture } = JSON.parse(readFileSync(new URL('./protocol-fixtures.json', import.meta.url), 'utf8'));
const pause = fixture.pauseResponse;

export async function startReviewMock() {
  let state = 'new';
  let toolCalls = 0;
  const server = createServer(async (request, response) => {
    function send(status, body) {
      response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      response.end(JSON.stringify(body));
    }

    try {
      if (request.method === 'POST' && request.url === fixture.toolPath) {
        let body = '';
        for await (const chunk of request) {
          body += chunk;
          if (body.length > 8192) return send(413, { error: 'sample_request_too_large' });
        }
        if (!isDeepStrictEqual(JSON.parse(body), fixture.toolRequest)) return send(400, { error: 'sample_request_mismatch' });
        if (state !== 'new') return send(409, { error: 'sample_already_submitted' });
        state = 'awaiting_review';
        return send(409, pause);
      }

      if (state !== 'new' && request.method === 'GET' && request.url === pause.statusUrl) {
        const completed = state === 'response_authorized';
        return send(200, {
          requestId: pause.requestId, state, expiresAt: pause.expiresAt,
          providerOutcome: completed ? 'confirmed_success' : null, providerStatus: completed ? 200 : null,
          responseRelease: completed ? 'authorized' : 'withheld', checkpointExpiresAt: pause.expiresAt,
        });
      }

      if (state !== 'new' && request.method === 'POST' && request.url === pause.resumeUrl) {
        for await (const chunk of request) {
          if (chunk.length) return send(400, { error: 'sample_resume_body_must_be_empty' });
        }
        if (state !== 'review_approved') return send(409, { error: 'sample_resume_unavailable' });
        toolCalls += 1;
        state = 'response_authorized';
        return send(200, fixture.resumeResponse);
      }
      return send(404, { error: 'sample_route_not_found' });
    } catch {
      return send(400, { error: 'sample_invalid_json' });
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = new URL('http://127.0.0.1');
  origin.port = String(server.address().port);
  return {
    origin: origin.origin,
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
    decide(approved) {
      assert.equal(state, 'awaiting_review');
      state = approved ? 'review_approved' : 'not_authorized';
    },
    toolCalls: () => toolCalls,
  };
}

export async function replayReview(log = console.log, approve = true) {
  const mock = await startReviewMock();
  try {
    const initial = await fetch(new URL(fixture.toolPath, mock.origin), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(fixture.toolRequest),
    });
    assert.equal(initial.status, 409);
    const handle = await initial.json();
    assert.equal(handle.error, 'mcp_review_required');
    log(`HTTP ${initial.status} ${handle.error} · ${handle.requestId}`);

    const statusUrl = new URL(handle.statusUrl, mock.origin);
    const resumeUrl = new URL(handle.resumeUrl, mock.origin);
    assert.equal(statusUrl.origin, mock.origin);
    assert.equal(resumeUrl.origin, mock.origin);
    const before = await (await fetch(statusUrl)).json();
    assert.equal(before.state, 'awaiting_review');
    log(`GET status → ${before.state} · tool calls: ${mock.toolCalls()}`);
    const premature = await fetch(resumeUrl, { method: 'POST' });
    assert.equal(premature.status, 409);
    await premature.body.cancel();
    assert.equal(mock.toolCalls(), 0);

    mock.decide(approve);
    const after = await (await fetch(statusUrl)).json();
    log(`GET status → ${after.state} · tool calls: ${mock.toolCalls()}`);
    if (after.state !== 'review_approved') return { state: after.state, toolCalls: mock.toolCalls() };

    const resumed = await fetch(resumeUrl, { method: 'POST' });
    assert.equal(resumed.status, 200);
    const result = await resumed.json();
    log(`POST resume → HTTP ${resumed.status} · tool calls: ${mock.toolCalls()}`);
    log(JSON.stringify(result, null, 2));
    return { state: 'resumed', toolCalls: mock.toolCalls(), result };
  } finally {
    await mock.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await replayReview(console.log, process.argv[2] !== '--decline');
}
