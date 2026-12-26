import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { FiscalPortalStatus } from "../types/portal";

export class FiscalPortalResource {
	constructor(private readonly http: HttpTransport) {}

	/** Whether the national NFS-e portal is answering for this key's environment. */
	status(options: CallOptions = {}): Promise<Result<FiscalPortalStatus>> {
		return this.http.request<FiscalPortalStatus>({
			method: "GET",
			path: "/fiscal-portal/status",
			workspaceId: options.workspaceId,
		});
	}
}
