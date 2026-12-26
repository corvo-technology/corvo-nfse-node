import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { NfeSettings, NfeSettingsUpdateParams } from "../types/nfe";

/** NF-e and NFC-e settings of a company (`/companies/{id}/nfe-settings`). */
export class NfeSettingsResource {
	constructor(private readonly http: HttpTransport) {}

	/** `missing` lists what the company still needs before it can issue; `readiness` is the SEFAZ check.
	 * `check: "sefaz"` asks the SEFAZ now and fills `readiness` with the live answer. */
	get(
		companyId: string,
		options: CallOptions & { check?: "sefaz" } = {},
	): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-settings`,
			query: { check: options.check },
			workspaceId: options.workspaceId,
		});
	}

	update(
		companyId: string,
		params: NfeSettingsUpdateParams,
		options: CallOptions = {},
	): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-settings`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}
}
