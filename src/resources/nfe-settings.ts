import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { NfeSettings, NfeSettingsUpdateParams } from "../types/nfe";

/** NF-e and NFC-e settings of a company (`/companies/{id}/nfe-settings`). */
export class NfeSettingsResource {
	constructor(private readonly http: HttpTransport) {}

	/** `missing` lists what the company still needs before it can issue; `readiness` is the SEFAZ check. */
	get(companyId: string): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-settings`,
		});
	}

	update(companyId: string, params: NfeSettingsUpdateParams): Promise<Result<NfeSettings>> {
		return this.http.request<NfeSettings>({
			method: "PUT",
			path: `/companies/${encodeURIComponent(companyId)}/nfe-settings`,
			body: params,
		});
	}
}
