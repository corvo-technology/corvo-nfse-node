import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type {
	Schedule,
	ScheduleListParams,
	ScheduleRun,
	ScheduleRunListParams,
	ScheduleUpdateParams,
} from "../types/schedule";

function listQuery(params: ScheduleListParams): Query {
	return {
		status: params.status,
		companyId: params.companyId,
		type: params.type,
		limit: params.limit,
		cursor: params.cursor,
	};
}

/**
 * Scheduled and recurring invoices (`/schedules`). Fields are snake_case. Create one with
 * `invoices.create` and `options.type` `SCHEDULE` or `RECURRING`.
 */
export class SchedulesResource {
	constructor(private readonly http: HttpTransport) {}

	list(
		params: ScheduleListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<Schedule>>> {
		return this.http.list<Schedule>("/schedules", listQuery(params), mapPlain, options.workspaceId);
	}

	iterate(
		params: ScheduleListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<Schedule, void, undefined> {
		return this.http.iterate<Schedule>(
			"/schedules",
			listQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	get(id: string, options: CallOptions = {}): Promise<Result<Schedule>> {
		return this.http.request<Schedule>({
			method: "GET",
			path: `/schedules/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** Change a schedule; applies to the next runs only. */
	update(
		id: string,
		params: ScheduleUpdateParams,
		options: CallOptions = {},
	): Promise<Result<Schedule>> {
		return this.http.request<Schedule>({
			method: "PATCH",
			path: `/schedules/${encodeURIComponent(id)}`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	pause(id: string, options: CallOptions = {}): Promise<Result<Schedule>> {
		return this.http.request<Schedule>({
			method: "POST",
			path: `/schedules/${encodeURIComponent(id)}/pause`,
			workspaceId: options.workspaceId,
		});
	}

	/** Resume a paused schedule at its next occurrence. */
	resume(id: string, options: CallOptions = {}): Promise<Result<Schedule>> {
		return this.http.request<Schedule>({
			method: "POST",
			path: `/schedules/${encodeURIComponent(id)}/resume`,
			workspaceId: options.workspaceId,
		});
	}

	/** Cancel a schedule (final). */
	cancel(id: string, options: CallOptions = {}): Promise<Result<Schedule>> {
		return this.http.request<Schedule>({
			method: "POST",
			path: `/schedules/${encodeURIComponent(id)}/cancel`,
			workspaceId: options.workspaceId,
		});
	}

	/** Log of every attempt to run the schedule, newest first. */
	listRuns(
		id: string,
		params: ScheduleRunListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<ScheduleRun>>> {
		return this.http.list<ScheduleRun>(
			`/schedules/${encodeURIComponent(id)}/runs`,
			{ type: params.type, limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}

	iterateRuns(
		id: string,
		params: ScheduleRunListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<ScheduleRun, void, undefined> {
		return this.http.iterate<ScheduleRun>(
			`/schedules/${encodeURIComponent(id)}/runs`,
			{ type: params.type, limit: params.limit, cursor: params.cursor },
			mapPlain,
			options.workspaceId,
		);
	}
}
