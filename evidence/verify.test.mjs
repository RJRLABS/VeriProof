import assert from 'node:assert/strict';
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runScenarios } from '../workshops/refund-approval/scenarios.mjs';
import { verifySample } from './verify.mjs';

const fixture = fileURLToPath(new URL('./sample/', import.meta.url));
const key = createPublicKey(readFileSync(new URL('./demo-signing-public.pem', import.meta.url)));

test('signed sample matches the default workshop run', () => {
  verifySample(fixture, key);
  const expected = runScenarios({ currency: 'USD', automaticLimitMinor: 50000 });
  assert.deepEqual(JSON.parse(readFileSync(join(fixture, 'events.json'))), expected.events);
  assert.deepEqual(JSON.parse(readFileSync(join(fixture, 'ledger.json'))), expected.payments);
});

test('an edited ledger and an untrusted key both fail verification', (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'veriproof-workshop-'));
  const names = ['events.json', 'ledger.json', 'manifest.json', 'manifest.sig'];
  context.after(() => {
    for (const name of names) unlinkSync(join(directory, name));
    rmdirSync(directory);
  });
  for (const name of names) copyFileSync(join(fixture, name), join(directory, name));
  writeFileSync(join(directory, 'ledger.json'), '[]\n');
  assert.throws(() => verifySample(directory, key), /File digest mismatch: ledger.json/);
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  assert.throws(() => verifySample(fixture, publicKey), /did not match the trusted demo key/);
});
