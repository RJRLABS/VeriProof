import { createHash, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const expectedFiles = ['events.json', 'ledger.json'];

export function verifySample(directory, trustedPublicKey) {
  const manifestBytes = readFileSync(join(directory, 'manifest.json'));
  const signature = readFileSync(join(directory, 'manifest.sig'), 'utf8').trim();
  if (!verify('sha256', manifestBytes, trustedPublicKey, Buffer.from(signature, 'base64'))) {
    throw new Error('The manifest signature did not match the trusted demo key.');
  }

  const manifest = JSON.parse(manifestBytes);
  if (manifest.format !== 'veriproof-refund-workshop-v1'
      || Object.keys(manifest.sha256).sort().join(',') !== expectedFiles.join(',')) {
    throw new Error('Unexpected workshop evidence manifest.');
  }
  for (const name of expectedFiles) {
    const hash = createHash('sha256').update(readFileSync(join(directory, name))).digest('hex');
    if (hash !== manifest.sha256[name]) {
      throw new Error(`File digest mismatch: ${name}.`);
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const directory = process.argv[2] ?? fileURLToPath(new URL('./sample/', import.meta.url));
  try {
    const key = readFileSync(new URL('./demo-signing-public.pem', import.meta.url));
    verifySample(directory, key);
    console.log('Verified the workshop signature and both signed files.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
