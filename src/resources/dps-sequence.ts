import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { DpsSequence, DpsSequenceSetParams } from "../types/company";
import type { DpsConfirmParams, DpsNumberingCheck } from "../types/nfe";

/** DPS numbering of a company (`/companies/{id}/dps-sequence`). */
export class DpsSequenceResource {
	constructor(private readonly http: HttpTransport) {}

	get(companyId: string): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence`,
		});
	}

	/**
	 * Continue the numbering from the last note issued elsewhere. A number below the current one is
	 * refused with `DPS_NUMBER_BELOW_CURRENT`.
	 */
	set(companyId: string, params: DpsSequenceSetParams): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence`,
			body: params,
		});
	}

	/** Ask the government which numbers from the next one on are already used (`POST .../check`). */
	check(companyId: string): Promise<Result<DpsNumberingCheck>> {
		return this.http.request<DpsNumberingCheck>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence/check`,
		});
	}

	/** Confirm the numbering, optionally from a `lastNumber` already used (`POST .../confirm`). */
	confirm(companyId: string, params: DpsConfirmParams = {}): Promise<Result<DpsSequence>> {
		return this.http.request<DpsSequence>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/dps-sequence/confirm`,
			body: params,
		});
	}
}
