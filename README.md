# HAR Release Gate

Compare browser network captures across releases and export a privacy-conscious evidence report. The review pools requests by a SHA-256 fingerprint of method, origin and path. Query strings, fragments, headers, cookies and bodies are omitted from reports. Hashes can be guessed from known URLs. This is not an anonymity guarantee.

## Use

Open the [live app](https://har-release-gate.pages.dev/). Load one baseline and one candidate locally for a free comparison. Paid batches support up to six captures, 2 MiB of JSON and 4,000 requests for US$30. Paid requests transmit supplied HAR data to the service. Remove sensitive data before uploading.

The report identifies increased error rates, p95 timing regressions, missing endpoints and added endpoints. The gate requests review for errors, slowdowns, missing endpoints, skipped requests or empty results. Compare captures collected under similar conditions. Pooled timing percentiles are sensitive to sample size and workload.

## API

POST JSON to \`/v1/preview\` with one baseline and one candidate, or \`/v1/pack\` with up to six captures for a 30 USDC x402 challenge. Each array contains full HAR objects with \`log.entries\`. Optional thresholds are \`minMs\` and \`relative\`, defaulting to 100 and 0.2. GET \`/payments\` for payment options. Stripe requires a configured \`STUDIO_STRIPE_SECRET_KEY\` server-side secret. Manual transfers require a delivery arrangement.

The \`/mcp\` endpoint exposes analysis, regression listing, evidence export and payment options. MCP analysis is limited to a pair of captures.

## Development

Run \`npm ci\`, \`npm test\` and \`npm run build:pages\`. Deploy the \`pages\` directory using Cloudflare Pages advanced mode. Never commit secrets.

MIT licensed.

## Local CI gate

Run \`node cli.mjs baseline.har candidate.har evidence.zip\` after installing dependencies. The command prints the report, creates a new ZIP without overwriting an existing file, and exits with 2 when review is required. Input errors exit with 1. A passing gate exits with 0.

Resolve a known endpoint to its report ID locally with \`node cli.mjs id GET 'https://example.com/path'\`. The MCP server also exposes \`fingerprint_endpoint\`. Query strings are ignored.
