import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Command } from "commander";
import type { Paginated } from "../../types/common";
import {
	INVOICE_CANCELLATION_REASONS,
	type Invoice,
	type InvoiceCancellationReason,
	type InvoiceListParams,
	type InvoiceStatus,
} from "../../types/invoice";
import { buildClient } from "../config";
import { type CliOptions, commonOptions } from "../options";
import { fail, failFatal, printJson, printPage } from "../output";
import { readPayload } from "../payload";

const DOC_TYPES = ["nfse", "nfe", "nfce"] as const;
const PRODUCT_TYPES = ["nfe", "nfce"] as const;

function checkType(value: string | undefined, allowed: readonly string[]): string | undefined {
	if (value === undefined) return undefined;
	if (!allowed.includes(value)) failFatal(`--type must be one of: ${allowed.join(", ")}`);
	return value;
}

function requireProductType(value: string | undefined): "nfe" | "nfce" {
	if (value === undefined) failFatal("--type is required (nfe or nfce)");
	return checkType(value, PRODUCT_TYPES) as "nfe" | "nfce";
}

function printData(data: unknown): void {
	process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
}

function toRow(invoice: Invoice): Record<string, unknown> {
	return {
		id: invoice.id,
		status: invoice.status,
		stage: invoice.stage,
		nfseNumber: invoice.nfseNumber ?? "-",
		amount: invoice.amount,
		customer: invoice.customerSnapshot?.name ?? "-",
		createdAt: invoice.createdAt,
	};
}

export function registerInvoices(program: Command): void {
	const invoices = program.command("invoices").description("Issue and inspect NFS-e invoices");

	commonOptions(invoices.command("list").description("List invoices"))
		.option("--type <type>", "nfse (default), nfe, nfce or all")
		.option("--origin <origin>", "dashboard, api, integration, schedule or import")
		.option("--company-id <id>", "Filter by company")
		.option("--status <status>", "Filter by status")
		.option("--from <date>", "Competence start date (ISO)")
		.option("--to <date>", "Competence end date (ISO)")
		.option("--external-id <id>", "Filter by externalId")
		.option("--customer-tax-id <id>", "Filter by customer CPF/CNPJ (digits)")
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const type = checkType(opts.type, [...DOC_TYPES, "all"]) as InvoiceListParams["type"];
			const params: InvoiceListParams = {
				type,
				origin: opts.origin as InvoiceListParams["origin"],
				companyId: opts.companyId,
				status: opts.status as InvoiceStatus | undefined,
				from: opts.from,
				to: opts.to,
				externalId: opts.externalId,
				customerTaxId: opts.customerTaxId,
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			};
			const result = await client.invoices.list(params);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			if (type && type !== "nfse") {
				return printPage(result.data as unknown as Paginated<Record<string, unknown>>, (doc) => ({
					id: doc.id,
					type: doc.type ?? type,
					status: doc.status,
					number: doc.number ?? "-",
					externalId: doc.externalId ?? "-",
					createdAt: doc.createdAt,
				}));
			}
			printPage(result.data as Paginated<Invoice>, toRow);
		});

	commonOptions(invoices.command("get").description("Get an invoice by id"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.get(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("create").description("Issue an invoice from a JSON payload"))
		.option("--file <path>", "JSON file with the invoice payload (- for stdin)")
		.option("--type <type>", "nfse (default), nfe or nfce: sets `type` in the payload")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.option("--email", "Also email the customer (options.email.send; sendEmail for nfe/nfce)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const type = checkType(opts.type, DOC_TYPES);
			if (type) payload.type = type;
			if (opts.email && (payload.type === "nfe" || payload.type === "nfce")) {
				payload.sendEmail = true;
			} else if (opts.email) {
				const options = (payload.options as Record<string, unknown> | undefined) ?? {};
				payload.options = { ...options, email: { send: true } };
			}
			const client = buildClient(opts);
			const result = await client.invoices.create(payload as never, {
				idempotencyKey: opts.idempotencyKey,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices
			.command("batch")
			.description("Issue up to 50 invoices from a JSON file with an invoices array"),
	)
		.option("--file <path>", "JSON file with the invoices (- for stdin)")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const items = payload.invoices;
			if (!Array.isArray(items)) failFatal('The payload must be { "invoices": [...] }');
			const client = buildClient(opts);
			const result = await client.invoices.createBatch(items as never);
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("calculate").description("Estimate the taxes of an invoice without issuing"),
	)
		.option("--file <path>", "JSON file with the invoice payload (- for stdin)")
		.option("--type <type>", "nfse (default), nfe or nfce: sets `type` in the payload")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const type = checkType(opts.type, DOC_TYPES);
			if (type && type !== "nfse") payload.type = type;
			const client = buildClient(opts);
			const result = await client.invoices.calculate(payload as never);
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("events").description("List invoice lifecycle events"))
		.argument("<id>")
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.events(id, {
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, (event) => ({
				toStatus: event.toStatus,
				fromStatus: event.fromStatus ?? "-",
				reason: event.reason ?? "-",
				createdAt: event.createdAt,
			}));
		});

	for (const format of ["pdf", "xml"] as const) {
		commonOptions(
			invoices.command(format).description(`Download the invoice ${format.toUpperCase()}`),
		)
			.argument("<id>")
			.option("-o, --output <path>", `Target file (default nfse-<id>.${format})`)
			.action(async function (this: Command, id: string) {
				const opts = this.opts() as CliOptions;
				const client = buildClient(opts);
				const result =
					format === "pdf" ? await client.invoices.pdf(id) : await client.invoices.xml(id);
				if (result.error) fail(result.error, Boolean(opts.json));
				const target = resolve(opts.output ?? `nfse-${id}.${format}`);
				writeFileSync(target, result.data.buffer);
				process.stdout.write(`Saved ${target} (${result.data.buffer.length} bytes)\n`);
			});
	}

	commonOptions(invoices.command("download-url").description("Get a signed download URL"))
		.argument("<id>")
		.option("--format <format>", "pdf or xml", "pdf")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			if (opts.format !== "pdf" && opts.format !== "xml") failFatal("--format must be pdf or xml");
			const client = buildClient(opts);
			const result = await client.invoices.downloadUrl(id, opts.format);
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("email").description("Send the invoice to the customer"))
		.argument("<id>")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.option("--to <email>", "Send to this address instead of the customer's")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.sendEmail(id, {
				idempotencyKey: opts.idempotencyKey,
				email: opts.to,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("cancel").description("Cancel an invoice"))
		.argument("<id>")
		.option("--reason <reason>", `NFS-e: ${INVOICE_CANCELLATION_REASONS.join(", ")}`)
		.option("--description <text>", "NFS-e: justification (15-255 chars for authorized invoices)")
		.option("--justification <text>", "NF-e/NFC-e: justification (15-255 chars)")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			if (opts.justification !== undefined) {
				const client = buildClient(opts);
				const result = await client.invoices.cancel(id, { justification: opts.justification });
				if (result.error) fail(result.error, Boolean(opts.json));
				return printData(result.data);
			}
			if (!opts.reason) failFatal("Pass --reason (NFS-e) or --justification (NF-e/NFC-e)");
			const reason = opts.reason as InvoiceCancellationReason;
			if (!INVOICE_CANCELLATION_REASONS.includes(reason)) {
				failFatal(`--reason must be one of: ${INVOICE_CANCELLATION_REASONS.join(", ")}`);
			}
			const client = buildClient(opts);
			const result = await client.invoices.cancel(id, {
				reason,
				description: opts.description,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("substitute").description("Replace an authorized invoice (JSON payload)"),
	)
		.argument("<id>")
		.option("--file <path>", "JSON file: { description, service?, purchaseOrder?, notes? }")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const client = buildClient(opts);
			const result = await client.invoices.substitute(id, payload as never, {
				idempotencyKey: opts.idempotencyKey,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("overview").description("Counts and daily activity"))
		.option("--period <period>", "7d or 30d", "7d")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			if (opts.period !== "7d" && opts.period !== "30d") failFatal("--period must be 7d or 30d");
			const client = buildClient(opts);
			const result = await client.invoices.overview({ period: opts.period });
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(
		invoices.command("review").description("Resolve invoices in manual review: retry or discard"),
	)
		.argument("<action>", "retry or discard")
		.argument("<ids...>", "Invoice ids (up to 100)")
		.action(async function (this: Command, action: string, ids: string[]) {
			const opts = this.opts() as CliOptions;
			if (action !== "retry" && action !== "discard") failFatal("action must be retry or discard");
			const client = buildClient(opts);
			const result = await client.invoices.review({ action, invoiceIds: ids });
			if (result.error) fail(result.error, Boolean(opts.json));
			process.stdout.write(`${JSON.stringify(result.data, null, 2)}\n`);
		});

	commonOptions(invoices.command("by-external-id").description("Find a note by your externalId"))
		.argument("<externalId>")
		.action(async function (this: Command, externalId: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.getByExternalId(externalId);
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(
		invoices
			.command("validate")
			.description("Dry-run an NF-e or NFC-e (nothing is sent or charged)"),
	)
		.option("--file <path>", "JSON file with the NF-e/NFC-e payload (- for stdin)")
		.option("--type <type>", "nfe or nfce: sets `type` in the payload")
		.option("--include-xml", "Also return the preview XML")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			const type = checkType(opts.type, PRODUCT_TYPES);
			if (type) payload.type = type;
			if (payload.type !== "nfe" && payload.type !== "nfce") {
				failFatal('Set --type nfe|nfce or "type" in the payload');
			}
			const client = buildClient(opts);
			const result = await client.invoices.validate(payload as never, {
				includeXml: opts.includeXml,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(
		invoices.command("correct").description("Send a correction letter (CC-e) of an NF-e"),
	)
		.argument("<id>")
		.requiredOption("--text <text>", "The correction, 15 to 1000 characters")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.correct(id, { correction: String(opts.text) });
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(invoices.command("resubmit").description("Correct and resend a rejected NF-e"))
		.argument("<id>")
		.option("--file <path>", "JSON file with the NF-e payload (- for stdin)")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const payload = await readPayload(opts.file);
			payload.type = "nfe";
			const client = buildClient(opts);
			const result = await client.invoices.resubmit(id, payload as never, {
				idempotencyKey: opts.idempotencyKey,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(invoices.command("discard").description("Give up a rejected NF-e"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.discard(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(invoices.command("sync").description("Ask the SEFAZ about an NF-e by its key"))
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.sync(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(
		invoices.command("timeline").description("Timeline of an NF-e/NFC-e: statuses, cancel, CC-e"),
	)
		.argument("<id>")
		.action(async function (this: Command, id: string) {
			const opts = this.opts() as CliOptions;
			const client = buildClient(opts);
			const result = await client.invoices.timeline(id);
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(
		invoices.command("inutilize").description("Void a range of NF-e/NFC-e numbers (irreversible)"),
	)
		.requiredOption("--type <type>", "nfe or nfce")
		.requiredOption("--company-id <id>", "Company")
		.requiredOption("--series <n>", "Series")
		.requiredOption("--start <n>", "First number")
		.requiredOption("--end <n>", "Last number")
		.requiredOption("--justification <text>", "15 to 255 characters")
		.option("--idempotency-key <key>", "Idempotency-Key header value")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const type = requireProductType(opts.type);
			const client = buildClient(opts);
			const result = await client.invoices.createInutilization(
				{
					type,
					companyId: String(opts.companyId),
					series: Number(opts.series),
					start: Number(opts.start),
					end: Number(opts.end),
					justification: String(opts.justification),
				},
				{ idempotencyKey: opts.idempotencyKey },
			);
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});

	commonOptions(invoices.command("inutilizations").description("List NF-e/NFC-e inutilizations"))
		.requiredOption("--type <type>", "nfe or nfce")
		.option("--company-id <id>", "Filter by company")
		.option("--status <status>", "pending, homologada or rejected")
		.option("--limit <n>", "Page size (1-1000)")
		.option("--cursor <cursor>", "Cursor from a previous page")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const type = requireProductType(opts.type);
			const client = buildClient(opts);
			const result = await client.invoices.listInutilizations({
				type,
				companyId: opts.companyId,
				status: opts.status as never,
				limit: opts.limit ? Number(opts.limit) : undefined,
				cursor: opts.cursor,
			});
			if (result.error) fail(result.error, Boolean(opts.json));
			if (opts.json) return printJson(result.data);
			printPage(result.data, (item) => ({
				id: item.id,
				series: item.series,
				range: `${item.start}-${item.end}`,
				status: item.status,
				createdAt: item.createdAt,
			}));
		});

	commonOptions(invoices.command("number-gaps").description("List skipped NF-e/NFC-e numbers"))
		.requiredOption("--type <type>", "nfe or nfce")
		.option("--company-id <id>", "Only this company")
		.action(async function (this: Command) {
			const opts = this.opts() as CliOptions;
			const type = requireProductType(opts.type);
			const client = buildClient(opts);
			const result = await client.invoices.numberGaps({ type, companyId: opts.companyId });
			if (result.error) fail(result.error, Boolean(opts.json));
			printData(result.data);
		});
}
