import type { Result } from "../error";
import { type DownloadedFile, type HttpTransport, type Query, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type {
	ImportEmitParams,
	ImportJob,
	ImportRow,
	ImportRowListParams,
	ImportRowUpdateParams,
	ImportStartParams,
	ImportStarted,
} from "../types/import";

function rowsQuery(params: ImportRowListParams): Query {
	return { status: params.status, cursor: params.cursor, limit: params.limit };
}

/** Spreadsheet imports (`/imports`). Fields are snake_case. */
export class ImportsResource {
	constructor(private readonly http: HttpTransport) {}

	/**
	 * Import invoices from a `.csv` or `.xlsx` file (`POST /imports`, multipart). Reading is
	 * asynchronous: follow the import with `get` until it is `ready`.
	 */
	start(params: ImportStartParams, options: CallOptions = {}): Promise<Result<ImportStarted>> {
		const form = new FormData();
		form.append("file", new Blob([params.file]), params.fileName ?? "import.csv");
		if (params.companyId !== undefined) form.append("companyId", params.companyId);
		return this.http.request<ImportStarted>({
			method: "POST",
			path: "/imports",
			body: form,
			workspaceId: options.workspaceId,
		});
	}

	/** Recent imports with their counters (newest first, at most 20). */
	list(params: { limit?: number } = {}, options: CallOptions = {}): Promise<Result<ImportJob[]>> {
		return this.http.request<ImportJob[]>({
			method: "GET",
			path: "/imports",
			query: { limit: params.limit },
			workspaceId: options.workspaceId,
		});
	}

	get(id: string, options: CallOptions = {}): Promise<Result<ImportJob>> {
		return this.http.request<ImportJob>({
			method: "GET",
			path: `/imports/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** Emit every valid row. Safe to call twice. */
	emit(
		id: string,
		params?: ImportEmitParams,
		options: CallOptions = {},
	): Promise<Result<ImportJob>> {
		return this.http.request<ImportJob>({
			method: "POST",
			path: `/imports/${encodeURIComponent(id)}/emit`,
			body: params && Object.keys(params).length > 0 ? params : undefined,
			workspaceId: options.workspaceId,
		});
	}

	/** Rows of an import, one page at a time (default 50, at most 200). */
	listRows(
		id: string,
		params: ImportRowListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<ImportRow>>> {
		return this.http.list<ImportRow>(
			`/imports/${encodeURIComponent(id)}/rows`,
			rowsQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	iterateRows(
		id: string,
		params: ImportRowListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<ImportRow, void, undefined> {
		return this.http.iterate<ImportRow>(
			`/imports/${encodeURIComponent(id)}/rows`,
			rowsQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	/** Correct one row and check it again (only while the import is `ready`). */
	updateRow(
		id: string,
		line: number,
		params: ImportRowUpdateParams,
		options: CallOptions = {},
	): Promise<Result<ImportRow>> {
		return this.http.request<ImportRow>({
			method: "PATCH",
			path: `/imports/${encodeURIComponent(id)}/rows/${line}`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Discard an import that has not been emitted. */
	discard(id: string, options: CallOptions = {}): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/imports/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** The spreadsheet template (CSV). */
	downloadTemplate(options: CallOptions = {}): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: "/imports/template",
			workspaceId: options.workspaceId,
		});
	}

	/** CSV with the rows that need attention and the reason. */
	downloadErrors(id: string, options: CallOptions = {}): Promise<Result<DownloadedFile>> {
		return this.http.requestRaw({
			method: "GET",
			path: `/imports/${encodeURIComponent(id)}/errors.csv`,
			workspaceId: options.workspaceId,
		});
	}
}
