export interface CorvoErrorDetail {
	field: string;
	code: string;
	message: string;
}

/** One note that matches an `externalId` (`409 EXTERNAL_ID_AMBIGUOUS` of `invoices.getByExternalId`). */
export interface CorvoExternalIdMatch {
	id: string;
	type: "nfse" | "nfe" | "nfce";
	status: string;
	createdAt: string;
}

/** An item of `error.details`: a validation problem, or a matching note for `EXTERNAL_ID_AMBIGUOUS`. */
export type CorvoErrorDetailItem = CorvoErrorDetail | CorvoExternalIdMatch;

export interface CorvoApiErrorInit {
	message: string;
	status: number;
	code: string;
	details?: CorvoErrorDetailItem[];
	requestId?: string;
	retryAfter?: number;
	cause?: unknown;
}

export class CorvoApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly details?: CorvoErrorDetailItem[];
	readonly requestId?: string;
	readonly retryAfter?: number;

	constructor(init: CorvoApiErrorInit) {
		super(init.message, init.cause !== undefined ? { cause: init.cause } : undefined);
		this.name = "CorvoApiError";
		this.status = init.status;
		this.code = init.code;
		this.details = init.details;
		this.requestId = init.requestId;
		this.retryAfter = init.retryAfter;
	}
}

export type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: CorvoApiError };
