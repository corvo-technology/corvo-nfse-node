import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type { CallOptions, Paginated } from "../types/common";
import type { Customer, CustomerSearchParams, CustomerUpdateParams } from "../types/customer";

function searchQuery(params: CustomerSearchParams): Query {
	return { search: params.search, limit: params.limit, cursor: params.cursor };
}

/**
 * Customers saved from accepted invoices (`/customers`). The `taxId` argument is the CPF or CNPJ
 * without punctuation, or the customer `id` (the only key of a customer abroad).
 */
export class CustomersResource {
	constructor(private readonly http: HttpTransport) {}

	/** Most recently used first. */
	search(
		params: CustomerSearchParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<Customer>>> {
		return this.http.list<Customer>(
			"/customers",
			searchQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	iterate(
		params: CustomerSearchParams = {},
		options: CallOptions = {},
	): AsyncGenerator<Customer, void, undefined> {
		return this.http.iterate<Customer>(
			"/customers",
			searchQuery(params),
			mapPlain,
			options.workspaceId,
		);
	}

	get(taxId: string, options: CallOptions = {}): Promise<Result<Customer>> {
		return this.http.request<Customer>({
			method: "GET",
			path: `/customers/${encodeURIComponent(taxId)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** Correct the name or the e-mail (`null` clears it). */
	update(
		taxId: string,
		params: CustomerUpdateParams,
		options: CallOptions = {},
	): Promise<Result<Customer>> {
		return this.http.request<Customer>({
			method: "PATCH",
			path: `/customers/${encodeURIComponent(taxId)}`,
			body: params,
			workspaceId: options.workspaceId,
		});
	}

	/** Forget a saved customer (issued invoices are not changed). */
	remove(
		taxId: string,
		options: CallOptions = {},
	): Promise<Result<Record<string, unknown> | null>> {
		return this.http.request<Record<string, unknown> | null>({
			method: "DELETE",
			path: `/customers/${encodeURIComponent(taxId)}`,
			workspaceId: options.workspaceId,
		});
	}
}
