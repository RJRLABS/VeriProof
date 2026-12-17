import { createServer } from 'node:http'
import { X509Certificate } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { isAbsolute } from 'node:path'
import { createCaseExecutionVerifier } from './case-execution-proof.mjs'
import { createCasePolicyIngress, isCasePolicyPath } from './case-policy-ingress.mjs'

async function setting(name) {
  const file = process.env[name]
  if (!file || !isAbsolute(file)) throw Error('Specify an absolute path for ' + name)
  return (await readFile(file, 'utf8')).trim()
}

export function createAdapter(configuration) {
  const proxy = createCasePolicyIngress(configuration)
  return createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (request, response) => {
    const abort = new AbortController()
    response.on('close', () => abort.abort())
    response.setHeader('Cache-Control', 'no-store')
    try {
      if (!isCasePolicyPath(request.url)) return response.writeHead(404).end()
      if (request.method !== 'POST') return response.writeHead(405, { Allow: 'POST' }).end()
      const { status, body } = await proxy(request, abort.signal)
      response.writeHead(status, body ? { 'Content-Type': 'application/json' } : {}).end(body)
    } catch {
      response.writeHead(503).end()
    } finally {
      request.resume()
    }
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const certificate = new X509Certificate(await setting('VERIPROOF_SALESFORCE_CASE_CERT_FILE'))
  const verifyExecution = createCaseExecutionVerifier({
    organizationId: process.env.VERIPROOF_SALESFORCE_ORG_ID,
    publicKey: certificate.publicKey,
    validFrom: Date.parse(certificate.validFrom),
    validTo: Date.parse(certificate.validTo),
  })
  const server = createAdapter({
    verifyExecution,
    ingestOrigin: process.env.VERIPROOF_SALESFORCE_INGEST_ORIGIN,
    ingestKey: await setting('VERIPROOF_SALESFORCE_CASE_KEY_FILE'),
    ingressToken: await setting('VERIPROOF_SALESFORCE_CASE_INGRESS_TOKEN_FILE'),
  })
  server.listen(17182, '127.0.0.1', () => console.log('Case adapter ready on 127.0.0.1:17182'))
}
