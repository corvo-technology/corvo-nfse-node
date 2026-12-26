import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { CallOptions } from "../types/common";
import type { WorkspaceSettings, WorkspaceSettingsUpdateParams } from "../types/settings";

/** Workspace settings of the office mode (`/settings`). */
export class SettingsResource {
	constructor(private readonly http: HttpTransport) {}

	get(options: CallOptions = {}): Promise<Result<WorkspaceSettings>> {
		return this.http.request<WorkspaceSettings>({
			method: "GET",
			path: "/settings",
			workspaceId: options.workspaceId,
		});
	}

	/** Omitted fields stay. `defaultDpsSeries: null` goes back to the default of the mode. */
	update(
		params: WorkspaceSettingsUpdateParams,
		options: CallOptions = {},
	): Promise<Result<WorkspaceSettings>> {
		return this.http.request<WorkspaceSettings>({
			method: "PATCH",
			path: "/settings",
			body: params,
			workspaceId: options.workspaceId,
		});
	}
}
