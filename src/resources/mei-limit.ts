import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { MeiLimit, MeiManualRevenueParams } from "../types/company";

/** Yearly revenue limit of a MEI company (`/companies/{id}/mei-limit`). */
export class MeiLimitResource {
	constructor(private readonly http: HttpTransport) {}

	/** `year` defaults to the current one. A company that is not MEI answers `applicable: false`. */
	get(companyId: string, options: CallOptions & { year?: number } = {}): Promise<Result<MeiLimit>> {
		return this.http.request<MeiLimit>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/mei-limit`,
			query: { year: options.year },
			workspaceId: options.workspaceId,
		});
	}

	/** Set what was billed outside Corvo in a year. Replaces the previous value (0 clears it). */
	setManualRevenue(
		companyId: string,
		params: MeiManualRevenueParams,
		options: CallOptions = {},
	): Promise<Result<MeiLimit>> {
		return this.http.request<MeiLimit>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/mei-limit/manual-revenue`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}
}
