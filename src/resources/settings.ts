import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { WorkspaceSettings, WorkspaceSettingsUpdateParams } from "../types/settings";

/** Workspace settings of the office mode (`/settings`). */
export class SettingsResource {
	constructor(private readonly http: HttpTransport) {}

	get(): Promise<Result<WorkspaceSettings>> {
		return this.http.request<WorkspaceSettings>({ method: "GET", path: "/settings" });
	}

	/** Omitted fields stay. `defaultDpsSeries: null` goes back to the default of the mode. */
	update(params: WorkspaceSettingsUpdateParams): Promise<Result<WorkspaceSettings>> {
		return this.http.request<WorkspaceSettings>({
			method: "PATCH",
			path: "/settings",
			body: params,
		});
	}
}
