# corvo-nfse-node

**The Node.js SDK and CLI for the [Corvo](https://corvo.tech) NFS-e API.** Register companies, calculate taxes, issue Brazilian service invoices (NFS-e), follow them by webhook and download the PDF and XML, from Node 18+, with typed results and no `try/catch` around every call.

- **Typed and promise-based.** Every method returns `{ data }` or `{ error }`. API, network and timeout failures never throw; the error carries the server's stable `code`, the HTTP `status`, the `requestId` and the field-level `details`.
- **Pagination built in.** Every list returns `{ data, pagination: { limit, hasMore, nextCursor } }`, and `iterate()` walks all pages for you.
- **Safe retries.** Issuing an invoice and sending an email accept an idempotency key.
- **Webhook signature check** with a timing-safe HMAC comparison.
- **A CLI** (`corvo`) for the same operations.
- **Small footprint.** The SDK uses the built-in `fetch`, `FormData`, `Blob` and `node:crypto`. The only dependency is `commander`, used by the CLI.

Full API reference: <https://corvo.tech/en/docs>. The machine-readable contract (OpenAPI 3.0, version 0.7.0, 128 operations) is at <https://corvo.tech/openapi.json>; a copy lives in [`spec/openapi.json`](spec/openapi.json).

## Install

```bash
npm install corvo-nfse-node
# or
yarn add corvo-nfse-node
```

For the CLI on your `PATH`: `npm install -g corvo-nfse-node`.

## Quickstart

Start with a `corvo_test_...` key: invoices issued with it have no fiscal value.

```ts
import { Corvo } from "corvo-nfse-node";

const corvo = new Corvo({
  apiKey: process.env.CORVO_API_KEY, // or just set CORVO_API_KEY
  // baseUrl: "https://api.corvo.tech", // default; also read from CORVO_BASE_URL
});

const { data, error } = await corvo.companies.list({ limit: 10 });
if (error) {
  // CorvoApiError: code, status, requestId, details, retryAfter
  console.error(error.code, error.status, error.requestId, error.details);
} else {
  console.log(data.data, data.pagination);
}
```

`new Corvo()` is the only call that throws: it fails fast when no API key is configured.

### Register a company

```ts
const { data: company, error } = await corvo.companies.create({
  legalName: "Empresa Exemplo Ltda",
  taxId: "11222333000181",
  taxRegime: "Simples Nacional", // "MEI" | "Simples Nacional" | "Lucro Presumido" | "Lucro Real"
  simplesRate: "6.54", // required for Simples Nacional: effective DAS rate (%), ignored for MEI
  municipalityCode: "3550308", // IBGE code, 7 digits
  defaultServiceCode: "010101", // optional: used when an invoice omits service.code
});
```

In `live`, also upload the A1 certificate. The company is ready when `company.status` is `"ready"` and `company.setupGaps` is empty.

```ts
import { readFileSync } from "node:fs";

await corvo.certificates.upload(company.id, {
  file: readFileSync("certificado.pfx"),
  fileName: "certificado.pfx",
  password: process.env.CERT_PASSWORD!,
});
```

### Estimate the taxes before issuing

Nothing is issued, stored or charged.

```ts
const { data: estimate } = await corvo.invoices.calculate({
  companyTaxId: "11222333000181",
  service: { description: "Consultoria" },
  amount: 1500,
  competenceDate: "2026-10-16",
});
// estimate.status is "ready" or "blocked" (a fiscal gap is data, not an error)
console.log(estimate?.taxes, estimate?.netReceivableAmount);
```

### Issue an invoice

Issuing is asynchronous: a successful call means the request was accepted, not that the invoice is authorized. Follow the status with `invoices.get()` or webhooks.

```ts
const { data: invoice, error } = await corvo.invoices.create(
  {
    companyTaxId: "11222333000181", // or companyId
    customer: { taxId: "52998224725", name: "Cliente", email: "cliente@example.com" }, // optional
    service: { description: "Consultoria" }, // code and city default to the company's
    amount: 150.5,
    competenceDate: "2026-10-16",
    options: { email: { send: true } },
  },
  { idempotencyKey: "order-42" }, // retry-safe: the same key never issues twice
);
```

### NF-e and NFC-e

NF-e (goods, model 55) and NFC-e (sale to the consumer, model 65) use the same `invoices` routes; `type` picks the document. They work with a `corvo_test_` key; live answers `NFE_PRODUCTION_DISABLED` for now. Corvo does not calculate taxes: you inform CFOP, NCM and CSOSN.

```ts
const nfe = {
  type: "nfe" as const, // or "nfce"
  companyId: company.id,
  externalId: "pedido-1042",
  items: [{ code: "A1", description: "Camiseta", ncm: "61091000", cfop: "5102", unit: "UN",
            quantity: 2, unitPrice: 50, discount: 5, tax: { csosn: "102" } }],
  recipient: { taxId: "52998224725", name: "Ana", indIeDest: 9 },
  payments: [{ tPag: "01", amount: 95 }],
};

await corvo.invoices.calculate(nfe);                 // estimate, nothing is issued
await corvo.invoices.validate(nfe);                  // dry-run: 422 with every problem at once
const { data } = await corvo.invoices.create(nfe, { idempotencyKey: "pedido-1042" }); // 202, queued
const doc = await corvo.invoices.get<Nfe>(data.id);  // import type { Nfe } from "corvo-nfse-node"

await corvo.invoices.cancel(doc.data.id, { justification: "Pedido cancelado pelo cliente" });
await corvo.invoices.correct(doc.data.id, { correction: "Corrigir o endereco de entrega" }); // CC-e, NF-e only

// Find a note by your own reference (404 if none, 409 EXTERNAL_ID_AMBIGUOUS if several)
const found = await corvo.invoices.getByExternalId("pedido-1042");
const list = await corvo.invoices.list({ type: "nfe", externalId: "pedido-1042" });

// Settings, skipped numbers and inutilization
await corvo.companies.nfeSettings.update(company.id, { defaultCsosn: "102" });
const gaps = await corvo.invoices.numberGaps({ type: "nfe" });
await corvo.invoices.createInutilization({
  type: "nfe", companyId: company.id, series: 1, start: 10, end: 12,
  justification: "Numeracao pulada por falha do sistema",
});
```

### Schedule or repeat an invoice

With `options.type` `SCHEDULE` (once) or `RECURRING` (every week, two weeks or month) the API does **not** create a note now: it answers `202` with a *schedule* (snake_case fields). The note is issued when the schedule runs (09:00 America/Sao_Paulo, Monday to Friday). `competenceDate` is the date of the first run and must be from tomorrow on.

```ts
const { data: schedule } = await corvo.invoices.create({
  companyTaxId: "11222333000181",
  service: { description: "Mensalidade" },
  amount: 300,
  competenceDate: "2026-12-01",
  options: { type: "RECURRING", recurrence: { frequency: "MONTHLY", endsOn: "2027-12-01" } },
}); // typed as Schedule: schedule.next_run_on, schedule.status ...

await corvo.schedules.pause(schedule.id);
const runs = await corvo.schedules.listRuns(schedule.id); // every attempt, newest first
```

When the type is not known at compile time, `data` is `Invoice | Schedule`: use `isSchedule(data)`.

### Look up a CNPJ, save customers and favorite services

```ts
const { data: cnpj } = await corvo.cnpj.lookup("11222333000181"); // legalName, simples, mei, address ...
const { data: customers } = await corvo.customers.search({ search: "ana" });
await corvo.customers.update("52998224725", { email: "novo@example.com" });
await corvo.companies.serviceFavorites.create(company.id, {
  label: "Consultoria", serviceCode: "010101", description: "Consultoria", amountCents: 150000,
});
```

### Office mode (accountant's office)

One certificate of the office issues for many companies, each of which grants it a power of attorney. It is off by default: the installation has to offer it and the workspace turns it on.

```ts
const { data: settings } = await corvo.settings.get(); // proxyModeAvailable, proxyMode
await corvo.settings.update({ proxyMode: true, defaultDpsSeries: "2" });

const { data: office } = await corvo.certificates.uploadOffice({
  file: readFileSync("escritorio.pfx"),
  password: process.env.CERT_PASSWORD!,
});

// Up to 100 CNPJs per call; every row is answered on its own.
const { data: batch } = await corvo.companies.createBatch({
  certificateId: office?.id,
  items: [{ cnpj: "11222333000181" }, { cnpj: "11444777000161", regime: "Simples Nacional", aliquota: "6.00" }],
});
for (const row of batch?.results ?? []) {
  if (row.status === "error") console.log(row.cnpj, row.code, row.message);
}

// Companies whose power of attorney has a problem
await corvo.companies.list({ proxyStatus: "problem" });
```

The batch looks up each CNPJ, so a full batch can take longer than the default 30 s: raise `timeoutMs` for it. At renewal, `certificates.replaceOffice(id, { file, password })` moves every company to the new certificate.

### MEI yearly limit

```ts
const { data: limit } = await corvo.companies.meiLimit.get(company.id, { year: 2026 });
console.log(limit?.status, limit?.percentUsed, limit?.remaining); // applicable: false when not MEI
await corvo.companies.meiLimit.setManualRevenue(company.id, { year: 2026, amount: 12000 }); // billed outside Corvo
```

A note that would pass the limit is still issued and carries `warnings` (`MEI_LIMIT_EXCEEDED` or `MEI_LIMIT_TOLERANCE_EXCEEDED`).

### NF-e sold through a marketplace

```ts
await corvo.companies.nfeMarketplaces.save(company.id, { name: "Loja Exemplo", cnpj: "11222333000181", storeId: "loja-1" });
const { data: marketplaces } = await corvo.companies.nfeMarketplaces.list(company.id);

// `nfe` as in "NF-e and NFC-e" above; with an intermediary, indPres defaults to 2 (internet)
await corvo.invoices.create({ ...nfe, indPres: 2, intermediary: { cnpj: "11222333000181", id: "loja-1" } });
```

### Customers abroad

A customer abroad has `taxId: null` and a `foreign` object: read, correct or forget them by `id`.

```ts
const { data: found } = await corvo.customers.search({ search: "acme" });
const abroad = found?.data.find((customer) => customer.taxId === null);
if (abroad) await corvo.customers.get(abroad.id);
```

To invoice one, send `customer.foreign` together with `service.foreignTrade` (required, type `InvoiceForeignTrade`).

### Substitute an invoice and send the monthly package to the accountant

```ts
await corvo.invoices.substitute(invoiceId, { description: "Descrição do serviço corrigida" }, { idempotencyKey: "sub-1" });
await corvo.invoices.sendEmail(invoiceId, { email: "outro@example.com" }); // another address than the customer's

await corvo.companies.accountantPackage.update(company.id, { accountantEmail: "contador@example.com" });
await corvo.companies.accountantPackage.send(company.id, { month: "2026-10" });
const { data: zip } = await corvo.companies.invoicePackage.download(company.id, { month: "2026-10" });
```

### Import a spreadsheet

```ts
const { data: job } = await corvo.imports.start({ file: readFileSync("notas.xlsx"), fileName: "notas.xlsx", companyId: company.id });
// follow it with corvo.imports.get(job.id) until status is "ready", then:
await corvo.imports.emit(job.id, { sendEmail: true });
const errors = await corvo.imports.downloadErrors(job.id); // CSV bytes
```

To declare a deduction from the ISS base, send `deduction` (greater than 0 and less than `amount` minus `discount`). The invoice is still issued for the full `amount`, and you are responsible for the declared value.

### Issue up to 50 invoices at once

`createBatch` takes 1 to 50 items (they can belong to different companies). Items are checked one by one: valid ones are saved together, invalid ones come back `rejected` and are not saved. Send an `idempotencyKey` per item, so repeating the batch after a timeout returns the saved ones with `replayed: true`.

```ts
const { data: batch, error } = await corvo.invoices.createBatch([
  { companyTaxId: "11222333000181", idempotencyKey: "sheet-row-2", service: { description: "Consultoria" }, amount: 150.5, competenceDate: "2026-10-16" },
  { companyTaxId: "11222333000181", idempotencyKey: "sheet-row-3", service: { description: "Manutenção" }, amount: 300, competenceDate: "2026-10-16" },
]);
for (const item of batch?.results ?? []) {
  if (item.status === "rejected") console.log(item.index, item.error?.code, item.error?.message);
}
```

The route allows 10 batches per minute per tenant (`429` with `Retry-After`).

### Workspaces: one for each of your clients

A workspace keeps the data of one company or client of your system apart, and uses your plan. It needs an **active paid plan** (with a test key too) and a `full_access` key. No new API key is created: you keep yours and say which workspace each call is about.

```ts
// 1. Create the workspace of a client and store its id with that client in your system.
const { data: workspace, error } = await corvo.workspaces.create({
  name: "Padaria Exemplo",
  externalId: "cliente-42", // your reference: the same one again returns the same workspace
  monthlyLimit: 100, // optional
});
if (error) throw error; // e.g. 403 ERROR_WORKSPACE_PLAN_REQUIRED
await db.clients.update("cliente-42", { corvoWorkspaceId: workspace.id });

// 2. Issue an invoice in it. The company must be registered in that same workspace.
const client = corvo.withWorkspace(workspace.id); // same key and settings; `corvo` is not changed
await client.companies.create(companyData);
await client.invoices.create(invoiceData, { idempotencyKey: "pedido-42" });

// ...or per call, which overrides the client's workspace:
await corvo.invoices.list({ limit: 10 }, { workspaceId: workspace.id });

// 3. Read what was used in the billing period.
const { data: usage } = await corvo.workspaces.usage();
for (const row of usage?.workspaces ?? []) console.log(row.name, row.used, row.remaining);

await corvo.workspaces.update(workspace.id, { monthlyLimit: null }); // null removes the limit
```

- `new Corvo({ workspaceId })` sets a default for every call. Without a workspace, requests use the workspace of the key.
- `workspaces.*`, `plans.*` and `health.*` never send it.
- Something that belongs to another workspace answers `404`, and so does a `workspaceId` that does not use your plan (`ERROR_WORKSPACE_NOT_FOUND`).
- In `update`, leaving `monthlyLimit` out keeps the limit; `null` removes it.
- Webhook events carry `workspaceId` (type `WebhookEventPayload`); your webhooks also receive the events of the workspaces that use your plan.

### Walk every page

```ts
for await (const invoice of corvo.invoices.iterate({ companyId, status: "authorized" })) {
  console.log(invoice.nfseNumber);
}
```

`iterate()` is the one helper that throws: it raises the `CorvoApiError` if a page fails.

### Download the PDF or XML

The invoice must be `authorized` and have its documents ready.

```ts
import { writeFileSync } from "node:fs";

const { data: pdf, error } = await corvo.invoices.pdf(invoice.id);
if (!error) writeFileSync("nfse.pdf", pdf.buffer); // also pdf.mimeType and pdf.fileName
```

### Cancel an invoice

```ts
const { data: invoice, error } = await corvo.invoices.cancel(invoiceId, {
  reason: "issue_error", // "issue_error" | "service_not_provided" | "other"
  description: "Wrong amount on the invoice", // 15-255 chars; optional only for a queued invoice
});
if (error) throw error; // e.g. 409 ERROR_INVOICE_NOT_CANCELLABLE, 422 invalid description
```

The reasons are also exported as `INVOICE_CANCELLATION_REASONS`. What comes back depends on the invoice:

- `queued`: cancelled at once, `status: "cancelled"` with `cancelledAt` set (HTTP 200).
- `authorized`: `status: "cancelling"` while the cancellation is processed at the Sefin (HTTP 202). Issuance credit is not refunded.
- `processing`: stays `processing` with `cancellationRequestedAt` set and is cancelled once authorized (HTTP 202).
- `retry_pending`, `reconciliation_required`, `manual_review`: `{ error }` with code `ERROR_INVOICE_NOT_CANCELLABLE` (409).

Repeating the call returns the current state. To learn the outcome, read the invoice again (or listen to the `nfse.invoice.cancelled` and `nfse.invoice.cancellation_rejected` webhooks):

```ts
const { data: current } = await corvo.invoices.get(invoiceId);
if (current?.status === "cancelled") {
  console.log("cancelled at", current.cancelledAt);
} else if (current?.status === "cancelling") {
  // still being processed, check again later
} else if (current?.status === "authorized" && current.lastErrorCode) {
  console.log("cancellation rejected:", current.lastErrorMessage);
}
```

The invoice also carries `cancellationReason`, `cancellationDescription`, `cancelledAt` and `cancellationRequestedAt` (all `null` until a cancellation is requested).

### Verify webhook signatures

```ts
import { CorvoWebhooks } from "corvo-nfse-node";

app.post("/webhooks", express.raw({ type: "application/json" }), (req, res) => {
  // Use the raw bytes: if the body is parsed and re-serialized first, the HMAC will not match.
  const signature = req.header("X-Corvo-Signature");
  if (!CorvoWebhooks.verifySignature(req.body, signature, process.env.WEBHOOK_SECRET!)) {
    return res.status(400).send("bad signature");
  }
  const event = JSON.parse(req.body.toString());
  // Deduplicate by event.id: the same event can be delivered more than once.
  res.sendStatus(204);
});
```

## Resources

Every one of the 128 operations of the contract has a method (`test/contract/coverage.test.ts` checks it).

| Resource | Methods |
| --- | --- |
| `corvo.companies` | `create`, `createBatch`, `list`, `iterate`, `get`, `update`, `remove` |
| `corvo.companies.accountantPackage` | `get`, `update`, `send`, `listSends` |
| `corvo.companies.invoicePackage` | `summary`, `download` (ZIP) |
| `corvo.companies.dpsSequence` | `get`, `set`, `check`, `confirm` |
| `corvo.companies.fiscalProfiles` | `list`, `upsert`, `approve` |
| `corvo.companies.serviceTaxProfiles` | `list`, `create`, `update`, `remove`, `approve` |
| `corvo.companies.serviceFavorites` | `list`, `create`, `remove` |
| `corvo.companies.nfeSettings` | `get`, `update` |
| `corvo.companies.meiLimit` | `get`, `setManualRevenue` |
| `corvo.companies.nfeMarketplaces` | `list`, `save`, `remove` |
| `corvo.workspaces` | `create`, `list`, `iterate`, `get`, `update`, `usage` |
| `corvo.certificates` | `upload`, `list`, `remove`, `listOffice`, `iterateOffice`, `uploadOffice`, `replaceOffice`, `removeOffice` |
| `corvo.settings` | `get`, `update` |
| `corvo.invoices` | `create`, `createBatch`, `calculate`, `validate`, `list`, `iterate`, `get`, `getByExternalId`, `events`, `timeline`, `pdf`, `xml`, `downloadUrl`, `sendEmail`, `cancel`, `substitute`, `overview`, `review`, `correct`, `resubmit`, `discard`, `sync`, `createInutilization`, `listInutilizations`, `numberGaps` |
| `corvo.customers` | `search`, `iterate`, `get`, `update`, `remove` |
| `corvo.cnpj` | `lookup` |
| `corvo.schedules` | `list`, `iterate`, `get`, `update`, `pause`, `resume`, `cancel`, `listRuns`, `iterateRuns` |
| `corvo.imports` | `start`, `list`, `get`, `emit`, `listRows`, `iterateRows`, `updateRow`, `discard`, `downloadTemplate`, `downloadErrors` |
| `corvo.integrations` | `listProviders`, `connections.*` (`create`, `list`, `get`, `validate`, `updateCredentials`, `activate`, `pause`, `disconnect`, `listRules`, `replaceRules`, `listEvents`, `listOperations`), `operations.list`, `get`, `ignore`, `resolve`, `completeCustomer`, `retry` |
| `corvo.webhooks` | `list`, `iterate`, `create`, `remove`, `test`, `deliveries.list`, `deliveries.iterate`, `deliveries.stats`, `deliveries.retry` |
| `corvo.credits` | `balance`, `plans`, `history`, `iterateHistory`, `previewPurchase` |
| `corvo.billing` | `plan`, `usage` |
| `corvo.fiscalPortal` | `status` |
| `corvo.plans` | `list`, `get`, `quote` (public price catalog) |
| `corvo.health` | `live`, `ready` |

Plan slugs are `free`, `solo`, `equipe`, `empresa`, `escala` (and `self-hosted`); treat them as open strings. `credits.balance()` returns `balance` (plan notes plus loose notes), `planRemaining` and `avulsoBalance`. Buying credits and changing plans happen in the dashboard.

A key only reaches the webhooks of its own environment: manage live webhooks with a `corvo_live_` key. Webhook URLs that resolve to private networks are refused.

## CLI

```bash
corvo login                                          # asks base URL and API key (hidden), checks them, saves
corvo login --base-url https://api.corvo.tech --api-key corvo_test_xxx   # non-interactive
corvo config set apiKey corvo_test_xxx               # or just: corvo config set corvo_test_xxx
corvo config set baseUrl https://api.corvo.tech      # optional; a lone URL works too
corvo config show                                    # base URL in use, key masked
corvo companies list --json
corvo invoices calculate --file nota.json
corvo invoices create --file nota.json --idempotency-key order-1 --email
corvo invoices batch --file lote.json   # { "invoices": [ ...up to 50 ] }
corvo invoices pdf <id> -o nota.pdf
corvo invoices cancel <id> --reason issue_error --description "Wrong amount on the invoice"
```

NF-e and NFC-e: `--type nfe|nfce` (NFS-e is the default).

```bash
corvo companies nfe-settings get <companyId>
corvo companies nfe-settings update <companyId> --file settings.json
corvo invoices calculate --type nfe --file nfe.json
corvo invoices validate --type nfe --file nfe.json --include-xml
corvo invoices create --type nfe --file nfe.json --idempotency-key pedido-1042
corvo invoices list --type nfce --external-id pedido-1042
corvo invoices by-external-id pedido-1042
corvo invoices cancel <id> --justification "Pedido cancelado pelo cliente"
corvo invoices correct <id> --text "Corrigir o endereco de entrega"   # NF-e only
corvo invoices number-gaps --type nfe
corvo invoices inutilize --type nfe --company-id <id> --series 1 --start 10 --end 12 --justification "Numeracao pulada por falha"
corvo invoices inutilizations --type nfe
```

```bash
corvo webhooks deliveries stats --hours 24
corvo credits balance
corvo credits preview --units 10
corvo cnpj 11222333000181
corvo customers search --search ana
corvo schedules list --status active
corvo imports start notas.xlsx --company-id <id>
corvo package download <companyId> --month 2026-10
corvo billing usage
corvo health live
```

Config precedence: flags (`--api-key`, `--base-url`) > env (`CORVO_API_KEY`, `CORVO_BASE_URL`) > `~/.config/corvo/config.json` (written by `corvo login` and `corvo config set`, with 0600 permissions). Every command accepts `--json` for raw output; API errors print `code`, `requestId` and field `details` to stderr and exit with code 1. Run `corvo --help` or `corvo <group> --help` for the full list.

## Self-hosted

Running your own Corvo? Point the SDK and the CLI at your API domain. Use the host only (for example `https://api.seudominio.com`): the SDK adds `/v1` itself. A trailing slash is fine, and `http://` is accepted for local instances such as `http://localhost:3000`.

```ts
const corvo = new Corvo({ apiKey: process.env.CORVO_API_KEY, baseUrl: "https://api.seudominio.com" });
```

```bash
export CORVO_BASE_URL=https://api.seudominio.com        # or: --base-url, or:
corvo config set baseUrl https://api.seudominio.com
corvo config show                                       # base URL in use and where it came from; the key is masked
```

API keys are created in your own dashboard. `corvo_test_` and `corvo_live_` keys work the same way as on the hosted service.

## Behavior

- **Auth.** Every request sends `X-API-Key`. Keys are `corvo_test_...` or `corvo_live_...` and belong to one account and environment. All routes live under `/v1`.
- **Base URL.** Defaults to `https://api.corvo.tech`. Plain `http://` is only accepted for loopback and private hosts unless you pass `allowInsecureHttp: true`.
- **Responses.** Single resources and lists come back as the API's `data`; lists add `pagination`. `204 No Content` resolves to `{ data: null }`, and PDF/XML downloads resolve to `{ buffer, mimeType, fileName }`.
- **Errors.** Network failures, timeouts, non-2xx responses and malformed JSON all resolve to `{ error }`. `code` is the API's `ERROR_*` code, falling back to `http_<status>`; transport failures use `network_error`, `timeout` and `invalid_json`. On `429`, `retryAfter` holds the seconds to wait.
- **Timeout.** 30 seconds by default (`timeoutMs`).
- **Idempotency.** `invoices.create` and `invoices.sendEmail` accept `{ idempotencyKey }`, sent as the `Idempotency-Key` header.
- **Environments.** The key decides the environment (`test` or `live`).
- **Workspaces.** `workspaceId` sends `Corvo-Workspace`; without it the workspace of the key is used. See [Workspaces](#workspaces-one-for-each-of-your-clients).

## Development

```bash
yarn install
yarn test        # vitest
yarn typecheck   # tsc --noEmit
yarn lint        # biome check
yarn build       # tsup (ESM + CJS + types)
yarn gen:types   # regenerate src/types/openapi.ts from spec/openapi.json
```

`test/contract/coverage.test.ts` loads `spec/openapi.json` and fails when an operation has no SDK method. To follow a new contract, replace `spec/openapi.json`, run `yarn gen:types` and map the new operations. Live contract tests run only when `CORVO_API_KEY` and `CORVO_BASE_URL` point to a reachable instance.

## Publishing a release

Releases are published by GitHub Actions with [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers). There is no npm token to store or rotate.

1. **One-time setup** on npmjs.com: open the package `corvo-nfse-node` → Settings → Trusted Publisher → GitHub Actions, and fill in organization `corvo-technology`, repository `corvo-nfse-node`, workflow filename `publish.yml` (leave environment empty).
2. **Prepare the version** in a pull request: bump `version` in `package.json` and add the entry to `CHANGELOG.md`.
3. **After the merge**, create and push the tag:

   ```bash
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```

   The `Publish` workflow checks that the tag matches `package.json`, runs lint, typecheck, tests and build, and publishes to npm.

## License

MIT, see [LICENSE](LICENSE).
