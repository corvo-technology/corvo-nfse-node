import type { Result } from "../error";
import { type DownloadedFile, type HttpTransport, type Query, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type {
	Invoice,
	InvoiceBatchItem,
	InvoiceBatchSummary,
	InvoiceCalculation,
	InvoiceCancelParams,
	InvoiceCreateParams,
	InvoiceDownloadUrl,
	InvoiceEmailResult,
	InvoiceEvent,
	InvoiceImmediateCreateParams,
	InvoiceListParams,
	InvoiceOverview,
	InvoiceReviewParams,
	InvoiceReviewResult,
	InvoiceScheduleCreateParams,
	InvoiceSubstituteParams,
} from "../types/invoice";
import type {
	InvoiceSummary,
	NfceCreateParams,
	NfceOfflineAccepted,
	Nfe,
	NfeAccepted,
	NfeCancelParams,
	NfeCorrectionParams,
	NfeCreateParams,
	NfeEvent,
	NfeInutilization,
	NfeInutilizationListParams,
	NfeInutilizeParams,
	NfeNumberGap,
	NfeNumberGapsParams,
	NfeResubmitParams,
	NfeTimelineEntry,
	NfeValidateParams,
	NfeValidation,
	ProductCalculateParams,
	ProductCalculation,
} from "../types/nfe";
import type { Schedule } from "../types/schedule";

export interface InvoiceIdempotencyOptions extends CallOptions {
	idempotencyKey?: string;
}

export interface InvoiceEmailOptions extends InvoiceIdempotencyOptions {
	/** Send to this address instead of the customer's. */
	email?: string;
	/** Replace the download link: the link of the e-mails already sent stops working. */
	regenerateLink?: boolean;
}

export class InvoicesResource {
	constructor(private readonly http: HttpTransport) {}

	/**
	 * Issue an invoice, or schedule one (`POST /invoices`). With `options.type` `IMMEDIATE` (the
	 * default) the answer is the queued `Invoice`; with `SCHEDULE` or `RECURRING` it is the
	 * `Schedule` (snake_case fields), and the note only exists when the schedule runs. Use
	 * `isSchedule` to tell the two apart when the type is not known at compile time. With
	 * `type: "nfe"` or `"nfce"` the answer is `NfeAccepted` (an off-line NFC-e answers
	 * `NfceOfflineAccepted`, with the QR Code); always send an `idempotencyKey` for those.
	 */
	create(
		params: NfeCreateParams | NfceCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<NfeAccepted | NfceOfflineAccepted>>;
	create(
		params: InvoiceScheduleCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Schedule>>;
	create(
		params: InvoiceImmediateCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Invoice>>;
	create(
		params: InvoiceCreateParams | NfeCreateParams | NfceCreateParams,
		options?: InvoiceIdempotencyOptions,
	): Promise<Result<Invoice | Schedule | NfeAccepted | NfceOfflineAccepted>>;
	create(
		params: InvoiceCreateParams | NfeCreateParams | NfceCreateParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<Invoice | Schedule | NfeAccepted | NfceOfflineAccepted>> {
		return this.http.request<Invoice | Schedule | NfeAccepted | NfceOfflineAccepted>({
			method: "POST",
			path: "/invoices",
			body: params,
			idempotencyKey: options.idempotencyKey,
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Request the issuance of 1 to 50 invoices in one call (`POST /invoices/batches`), for one
	 * company or several. Items are checked one by one: valid ones are saved together, invalid ones
	 * come back `rejected` with the reason and are not saved. Match `results[].index` to the item
	 * you sent, fix only the rejected ones and send them again. Send an `idempotencyKey` per item: the
	 * `Idempotency-Key` header is not used by this route.
	 */
	createBatch(
		invoices: InvoiceBatchItem[],
		options: CallOptions = {},
	): Promise<Result<InvoiceBatchSummary>> {
		return this.http.request<InvoiceBatchSummary>({
			method: "POST",
			path: "/invoices/batches",
			body: { invoices },
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Pre-emission tax estimate (`POST /invoices/calculate`): nothing is issued, stored or charged.
	 * A fiscal problem is not an error: it comes back with `status: "blocked"`.
	 */
	calculate(
		params: ProductCalculateParams,
		options?: CallOptions,
	): Promise<Result<ProductCalculation>>;
	calculate(
		params: InvoiceCreateParams,
		options?: CallOptions,
	): Promise<Result<InvoiceCalculation>>;
	calculate(
		params: InvoiceCreateParams | ProductCalculateParams,
		options: CallOptions = {},
	): Promise<Result<InvoiceCalculation | ProductCalculation>> {
		return this.http.request<InvoiceCalculation | ProductCalculation>({
			method: "POST",
			path: "/invoices/calculate",
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Get an invoice by id. An NF-e or NFC-e has `type: "nfe" | "nfce"`: call `get<Nfe>(id)` when you
	 * know it is one (the default `Invoice` is the NFS-e).
	 */
	get<T extends Invoice | Nfe = Invoice>(
		id: string,
		options: CallOptions = {},
	): Promise<Result<T>> {
		return this.http.request<T>({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** List invoices. `type` `nfe` or `nfce` lists `Nfe`; `all` lists `InvoiceSummary` of every type. */
	list(
		params: InvoiceListParams & { type: "nfe" | "nfce" },
		options?: CallOptions,
	): Promise<Result<Paginated<Nfe>>>;
	list(
		params: InvoiceListParams & { type: "all" },
		options?: CallOptions,
	): Promise<Result<Paginated<InvoiceSummary>>>;
	list(params?: InvoiceListParams, options?: CallOptions): Promise<Result<Paginated<Invoice>>>;
	list(
		params: InvoiceListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<Invoice | Nfe | InvoiceSummary>>> {
		return this.http.list<Invoice | Nfe | InvoiceSummary>(
			"/invoices",
			this.listQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	iterate(
		params: InvoiceListParams & { type: "nfe" | "nfce" },
		options?: CallOptions,
	): AsyncGenerator<Nfe, void, undefined>;
	iterate(
		params: InvoiceListParams & { type: "all" },
		options?: CallOptions,
	): AsyncGenerator<InvoiceSummary, void, undefined>;
	iterate(
		params?: InvoiceListParams,
		options?: CallOptions,
	): AsyncGenerator<Invoice, void, undefined>;
	iterate(
		params: InvoiceListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<Invoice | Nfe | InvoiceSummary, void, undefined> {
		return this.http.iterate<Invoice | Nfe | InvoiceSummary>(
			"/invoices",
			this.listQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	/**
	 * Find a note by your own reference (`GET /invoices/external/{externalId}`), exact match, any
	 * type. `404` when there is none; `409 EXTERNAL_ID_AMBIGUOUS` when more than one note has it
	 * (then narrow with `list({ externalId, type })`).
	 */
	getByExternalId<T extends Invoice | Nfe = Invoice | Nfe>(
		externalId: string,
		options: CallOptions = {},
	): Promise<Result<T>> {
		return this.http.request<T>({
			method: "GET",
			path: `/invoices/external/${encodeURIComponent(externalId)}`,
			workspaceId: options.workspaceId,
		});
	}

	events(
		id: string,
		params: { limit?: number; cursor?: string } = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<InvoiceEvent>>> {
		return this.http.list<InvoiceEvent>(
			`/invoices/${encodeURIComponent(id)}/events`,
			{ limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	/** Timeline of an NF-e or NFC-e (`GET /invoices/{id}/events`): statuses, cancellation and CC-e. */
	timeline(id: string, options: CallOptions = {}): Promise<Result<NfeTimelineEntry[]>> {
		return this.http.request<NfeTimelineEntry[]>({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/events`,
			workspaceId: options.workspaceId,
		});
	}

	/** `layout: "a4"` prints a NFC-e on A4 instead of the 80 mm cupom; other types ignore it. */
	pdf(
		id: string,
		options: CallOptions & { layout?: "80mm" | "a4" } = {},
	): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/pdf`,
			query: { layout: options.layout },
			workspaceId: options.workspaceId,
		});
	}

	xml(id: string, options: CallOptions = {}): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/invoices/${encodeURIComponent(id)}/xml`,
			workspaceId: options.workspaceId,
		});
	}

	downloadUrl(
		id: string,
		format: "pdf" | "xml",
		options: CallOptions = {},
	): Promise<Result<InvoiceDownloadUrl>> {
		return this.http.request<InvoiceDownloadUrl>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/download-url`,
			body: { format },
			workspaceId: options.workspaceId,
		});
	}

	/** Request the invoice e-mail (`POST /invoices/{id}/email`), to the customer or to `options.email`. */
	sendEmail(id: string, options: InvoiceEmailOptions = {}): Promise<Result<InvoiceEmailResult>> {
		return this.http.request<InvoiceEmailResult>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/email`,
			body:
				options.email !== undefined || options.regenerateLink !== undefined
					? { email: options.email, regenerateLink: options.regenerateLink }
					: undefined,
			idempotencyKey: options.idempotencyKey,
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Replace an authorized invoice with a corrected one (`POST /invoices/{id}/substitute`): only
	 * `description` (why), `service.description`, `purchaseOrder` and `notes` can change.
	 */
	substitute(
		id: string,
		params: InvoiceSubstituteParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<Invoice>> {
		return this.http.request<Invoice>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/substitute`,
			body: params,
			idempotencyKey: options.idempotencyKey,
			workspaceId: options.workspaceId,
		});
	}

	/** Counts and daily activity of the key's environment (`GET /invoices/overview`). */
	overview(
		params: { period?: "7d" | "30d" } = {},
		options: CallOptions = {},
	): Promise<Result<InvoiceOverview>> {
		return this.http.request<InvoiceOverview>({
			method: "GET",
			path: "/invoices/overview",
			query: { period: params.period },
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Resolve invoices in `manual_review` (up to 100): `retry` sends the same DPS again, `discard`
	 * rejects it once the portal confirms the DPS was never registered.
	 */
	review(
		params: InvoiceReviewParams,
		options: CallOptions = {},
	): Promise<Result<InvoiceReviewResult>> {
		return this.http.request<InvoiceReviewResult>({
			method: "POST",
			path: "/invoices/review",
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Cancel an invoice (`POST /invoices/{id}/cancel`). A queued invoice is cancelled at once
	 * (`status: "cancelled"`); an authorized one moves to `cancelling` while the cancellation is
	 * processed, and a processing one keeps `processing` with `cancellationRequestedAt` set.
	 * Call `get` later to see the outcome: `cancelled` when done, or back to `authorized` with
	 * `lastErrorCode` when the cancellation was rejected.
	 */
	cancel(id: string, params: NfeCancelParams, options?: CallOptions): Promise<Result<Nfe>>;
	cancel(id: string, params: InvoiceCancelParams, options?: CallOptions): Promise<Result<Invoice>>;
	cancel(
		id: string,
		params: InvoiceCancelParams | NfeCancelParams,
		options: CallOptions = {},
	): Promise<Result<Invoice | Nfe>> {
		return this.http.request<Invoice | Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/cancel`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/**
	 * Dry-run of an NF-e or NFC-e (`POST /invoices/validate`): runs every check and the official
	 * layout, sends nothing and charges nothing. A failure is a `422` error with all the problems in
	 * `details`. `includeXml` also returns the preview XML.
	 */
	validate(
		params: NfeValidateParams,
		options: CallOptions & { includeXml?: boolean } = {},
	): Promise<Result<NfeValidation>> {
		return this.http.request<NfeValidation>({
			method: "POST",
			path: "/invoices/validate",
			query: { includeXml: options.includeXml ? "true" : undefined },
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Send a correction letter (CC-e) of an authorized NF-e (`POST /invoices/{id}/corrections`). */
	correct(
		id: string,
		params: NfeCorrectionParams,
		options: CallOptions = {},
	): Promise<Result<NfeEvent>> {
		return this.http.request<NfeEvent>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/corrections`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Correct and send a rejected NF-e again (`PUT /invoices/{id}`): keeps the number, draws a new key. */
	resubmit(
		id: string,
		params: NfeResubmitParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<NfeAccepted>> {
		return this.http.request<NfeAccepted>({
			method: "PUT",
			path: `/invoices/${encodeURIComponent(id)}`,
			body: params,
			idempotencyKey: options.idempotencyKey,
			workspaceId: options.workspaceId,
		});
	}

	/** Give up a rejected NF-e (`POST /invoices/{id}/discard`); its number then needs an inutilization. */
	discard(id: string, options: CallOptions = {}): Promise<Result<Nfe>> {
		return this.http.request<Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/discard`,
			workspaceId: options.workspaceId,
		});
	}

	/** Ask the SEFAZ about the note by its access key (`POST /invoices/{id}/sync`). */
	sync(id: string, options: CallOptions = {}): Promise<Result<Nfe>> {
		return this.http.request<Nfe>({
			method: "POST",
			path: `/invoices/${encodeURIComponent(id)}/sync`,
			workspaceId: options.workspaceId,
		});
	}

	/** Void a range of NF-e or NFC-e numbers that will never be used (`POST /invoices/inutilizations`). */
	createInutilization(
		params: NfeInutilizeParams,
		options: InvoiceIdempotencyOptions = {},
	): Promise<Result<NfeInutilization>> {
		return this.http.request<NfeInutilization>({
			method: "POST",
			path: "/invoices/inutilizations",
			body: params,
			idempotencyKey: options.idempotencyKey,
			workspaceId: options.workspaceId,
		});
	}

	listInutilizations(
		params: NfeInutilizationListParams,
		options: CallOptions = {},
	): Promise<Result<Paginated<NfeInutilization>>> {
		return this.http.list<NfeInutilization>(
			"/invoices/inutilizations",
			{
				type: params.type,
				companyId: params.companyId,
				status: params.status,
				limit: params.limit,
				cursor: params.cursor,
			},
			mapPlain,
			options.workspaceId,
		);
	}

	/** Numbering gaps per company and series (`GET /invoices/number-gaps`). */
	numberGaps(
		params: NfeNumberGapsParams,
		options: CallOptions = {},
	): Promise<Result<NfeNumberGap[]>> {
		return this.http.request<NfeNumberGap[]>({
			method: "GET",
			path: "/invoices/number-gaps",
			query: { type: params.type, companyId: params.companyId },
			workspaceId: options.workspaceId,
		});
	}

	private listQuery(params: InvoiceListParams): Query {
		return {
			type: params.type,
			origin: params.origin,
			companyId: params.companyId,
			status: params.status,
			from: params.from,
			to: params.to,
			externalId: params.externalId,
			customerTaxId: params.customerTaxId,
			limit: params.limit,
			cursor: params.cursor,
		};
	}
}
