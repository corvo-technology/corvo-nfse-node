# Changelog

## 0.7.0 (2026-12-25)

Updates the SDK to the public API contract 0.7.0 (`spec/openapi.json`, 128 operations): workspaces. No method was removed or renamed, and a client without `workspaceId` sends the same requests as before. Needs an API that serves contract 0.7.0.

### Added

- `workspaces.create/list/iterate/get/update/usage`, with `Idempotency-Key` on `create`. In `update`, `monthlyLimit: null` removes the limit and leaving it out keeps it.
- The `Corvo-Workspace` header as `workspaceId`: a client option, a per-call option (`CallOptions`) on every operation that accepts it, and `corvo.withWorkspace(id)`. An empty id throws instead of falling back to the workspace of the key.
- `workspaceId` on webhook events (new type `WebhookEventPayload`) and on `WebhookDelivery`.
- `QuotaStatus` gains `shared` and the reason `workspace_limit_reached`; `CreditTransaction.source` gains `shared`.
- New error codes reach `CorvoApiError.code` like any other: `ERROR_WORKSPACE_*` and `ERROR_ACCOUNT_DELETION_PENDING`.

### Type changes to check when upgrading

- `WebhookDelivery.payload` is now `WebhookEventPayload & Record<string, unknown>` (it was `Record<string, unknown>`): reading it keeps working, but a payload built by hand (test mocks) needs the event fields.
- An exhaustive `switch` over `QuotaStatus.reason` or `CreditTransaction.source` needs the new value.

## 0.6.0 (2026-12-25)

Updates the SDK to the public API contract 0.6.0 (`spec/openapi.json`, 123 operations), covering 0.5.0, 0.6.0 and the unreleased additions. No method was removed or renamed.

### Added

- Office mode: `settings.get/update`, `certificates.listOffice/iterateOffice/uploadOffice/replaceOffice/removeOffice`, `companies.createBatch`, `companies.list({ proxyStatus })`; `Company` gains `certificateId`, `dpsSeries`, `proxyStatus`, `proxyCheckedAt`, `proxyLastError`; `Certificate` gains `purpose`; `Invoice` gains `certificate` and `authorizedBy`; `dpsSequence.set` takes `series`.
- MEI yearly limit: `companies.meiLimit.get/setManualRevenue`, `openingDate` on companies and CNPJ lookups, `warnings` on invoices.
- NF-e marketplaces: `companies.nfeMarketplaces.list/save/remove`, `indPres` and `intermediary` on the NF-e body.
- Foreign trade: `service.foreignTrade` (type `InvoiceForeignTrade`); customers abroad (`id`, `foreign`); alphanumeric CNPJ.
- `InvoiceSummary` gains `customerName`, `description`, `itemCount`, `scheduledFor`, `portalFlag`, `errorCode`, `errorMessage`; integration sale detail gains `remembersCustomer`; service tax profiles gain `pisCofinsCst` and `approximateTaxRates`; `simplesApuracao` accepts `ISS_MUNICIPAL`.
- Parameters of the contract that the SDK did not send yet: `invoices.pdf(id, { layout })`, `invoices.sendEmail(id, { regenerateLink })`, `serviceFavorites.list(id, { kind })`, `schedules.list/listRuns({ type })`, `webhooks.deliveries.list({ invoiceId, documentId, eventType, status })`.
- The new response enums are typed as open (`"ok" | "problem" | ... | (string & {})`).

### Type changes to check when upgrading

Runtime behavior of existing calls is unchanged, but TypeScript code may need a `null` check:

- `Customer.taxId` is now `string | null` (`null` for a customer abroad; use `id`).
- `Certificate.companyId` is now `string | null` (`null` for an office certificate, which `certificates.list` also returns when the company uses one).
- `DpsSequenceSetParams.lastNumber` is now optional.
- Response types (`Company`, `Certificate`, `Customer`, `InvoiceSummary` and others) have new required fields, which matters if you build them by hand, for example in test mocks.

## 0.4.1 (2026-11-28)

Aligns the SDK with the final 0.4.0 contract (`spec/openapi.json`, request bodies now declared for `validate`, `resubmit`, `correct` and `createInutilization`).

### Changed

- `invoices.calculate` for products (`type: "nfe" | "nfce"`) now returns the typed `ProductCalculation` (items with `icmsSn`, `approximateTaxes`, `ibsCbs`, `warnings`, and `totals`); the NFS-e body still returns `InvoiceCalculation`.
- `409 EXTERNAL_ID_AMBIGUOUS` of `invoices.getByExternalId`: `error.details` is the list of matching notes (`{ id, type, status, createdAt }`, type `CorvoExternalIdMatch`). `CorvoApiError.details` is now `CorvoErrorDetailItem[]` (a validation detail or a match).
- Bundled spec updated to the final 0.4.0; `companies.nfeSettings.get(id, { check: "sefaz" })` and `corvo companies nfe-settings get --check-sefaz` ask the SEFAZ now.

## 0.4.0 (2026-11-28)

Updates the SDK to the public API contract 0.4.0 (`spec/openapi.json`, 111 operations). Additive: no public method was removed or renamed.

### Added

- NF-e (model 55) and NFC-e (model 65) on `invoices`: `create` (`type: "nfe" | "nfce"`, `Idempotency-Key`; an off-line NFC-e answers `NfceOfflineAccepted`), `calculate` (products), `validate` (dry-run, `includeXml`), `get<Nfe>`, `list({ type })` and `iterate({ type })` (`nfe`, `nfce`, or `all` with `InvoiceSummary`), `cancel(id, { justification })`, `correct` (CC-e, NF-e only), `resubmit`, `discard`, `sync`, `timeline`.
- `invoices.getByExternalId` (`GET /invoices/external/{externalId}`: exact match, `404`, `409 EXTERNAL_ID_AMBIGUOUS`) and the `externalId`, `type` and `origin` list filters.
- Inutilization and numbering: `invoices.createInutilization`, `listInutilizations`, `numberGaps`.
- `companies.nfeSettings.get/update`, `companies.dpsSequence.check/confirm`.
- `integrations.operations.list/get/ignore/resolve`.
- Webhook events: `WEBHOOK_EVENTS` now has the 42 events of the contract (`nfe.document.*`, `nfce.document.*`, inutilization and contingency).
- Types for items (`ncm`, `cfop`, `tax.csosn`, `pCredSN`, `discount`, `freight`, `insurance`, `other`), recipient, payments (`tPag`, `card`), `Nfe`, events and settings.
- CLI: `--type nfse|nfe|nfce` on `invoices list|create|calculate`; `invoices cancel --justification` for NF-e/NFC-e; new `invoices validate|correct|resubmit|discard|sync|timeline|by-external-id|inutilize|inutilizations|number-gaps`; `companies nfe-settings get|update`; `config show` (base URL in use and masked key); `corvo login` (asks base URL and hidden API key, checks them against the API, saves them); `config set <key-or-url>` recognizes a lone API key or URL and explains unknown keys; the config file is always 0600 and its directory 0700.

### Compatibility notes

- `invoices.get`, `invoices.cancel` and `invoices.list` keep returning the NFS-e `Invoice` by default; the NF-e shapes come through generics and overloads (`get<Nfe>(id)`, `list({ type: "nfe" })`, `cancel(id, { justification })`).
- `invoices.events` still answers the NFS-e events; use `timeline` for an NF-e or NFC-e.
- `invoices.create` and `invoices.calculate` accept the NF-e and NFC-e bodies in addition to the NFS-e one.

## 0.3.0 (2026-11-24)

Updates the SDK to the public API contract 0.3.0 (`spec/openapi.json`, 94 operations).

### Breaking

- Plan slugs: `developer`, `growth`, `scale` and `volume` are gone; they are now `free`, `solo`, `equipe`, `empresa`, `escala` (and `self-hosted`).
- `invoices.create` with `options.type` `SCHEDULE` (and the new `RECURRING`) returns a `Schedule` (snake_case), not an `Invoice`. The method is overloaded by `options.type`; use `isSchedule()` when it is not known.
- `credits.balance()`: removed `overageUnits` and `overageAmountCents`; added `planRemaining` and `avulsoBalance` (`balance` includes the loose notes). `tenantId` is no longer returned.
- `billing.plan()`: removed `usage.overage_units` and `usage.overage_amount_cents`; added `usage.avulso_balance` and `subscription.stripe_portal_available`, `stripe_subscription`, `pix_subscription`. A workspace without plan answers `404` `NO_PLAN_ASSIGNED`.
- Credit purchase preview is `credits.previewPurchase(units)` (`GET /credits/purchase/preview`).
- Types follow the contract exactly (see `src/types/openapi.ts`): the `Invoice` fields `documentsReadyAt`, `documentsStatus`, `emailStatus`, `lastEmailStatus`, `stage`; 12 webhook events (`nfse.invoice.taker_rejected` added); `Webhook.environment`; `webhooks.test()` returns `{ sent: false, error, statusCode }` on a failed delivery.
- A test key can no longer manage live webhooks, and webhook URLs on private networks are refused (API behavior).

- `companies.invoicePackage.summary()`: `total` is now a decimal string such as `"1234.50"` (was a number).
- `companies.update()`: `taxId` was removed from the params (the CNPJ cannot be changed).
- `nfseNumber`, `dpsNumber` and `DpsSequence.lastNumber` are integers (int64, at least 1).
- `invoices.sendEmail` and `imports.emit` send no body when there are no params; `invoices.batch` error `details` can be an array of issues or an object.

### Added

- Resources: `customers`, `cnpj`, `schedules`, `imports`, `integrations` (providers, connections, operations), `fiscalPortal`.
- Under `companies`: `accountantPackage`, `invoicePackage` (summary and ZIP), `dpsSequence`, `fiscalProfiles`, `serviceTaxProfiles`, `serviceFavorites`.
- `invoices.substitute`, `invoices.overview`, `invoices.review`; `invoices.list({ customerTaxId })`; `invoices.sendEmail(id, { email })`.
- Request fields: `RECURRING` with `recurrence`, `purchaseOrder`, `notes`, `customer.foreign`, `service.fiscal`.
- CLI: `cnpj`, `customers`, `schedules`, `imports`, `package`, `credits preview`, `invoices substitute|overview|review`, `invoices list --customer-tax-id`, `invoices email --to`.
- `User-Agent: corvo-nfse-node/<version>` on every request; `PUT` in the transport.
- Public plan endpoints `plans.list({ cycle })` and `plans.get(slug, { cycle })` (`GET /plans`, `GET /plans/{slug}`, no API key); they return `PlanPrice` (`monthlyEquivalentCents`, `chargeTotalCents`, ...). `PlanQuote` is now an alias of it.
- Nullable fields in the contract: `Company` (`tradeName`, `address*`, `municipalReg`, `defaultServiceCode`, tax rates), `Invoice` (`emailStatus`, `lastEmailStatus`, `cancellationReason`, `portalFlag`, `customerSnapshot`) and `invoices.calculate` (`classification`, `applicability`, `calculation`).
- `spec/openapi.json` (vendored contract), `scripts/gen-types.mjs` (`yarn gen:types`) and `test/contract/coverage.test.ts` (every operationId must be implemented and hit the contract's method and path).
- GitHub Actions: `ci.yml` (lint, typecheck, test, build on Node 18, 20, 22) and `publish.yml` (tag `v*`, npm with provenance).

### Changed

- `companies.remove` and `customers.remove` resolve to the response `data` (`null` or an object).
- `TaxRegime` accepts `Lucro Presumido` and `Lucro Real` as in the contract.

## 0.2.0

First contract the SDK was written for.
