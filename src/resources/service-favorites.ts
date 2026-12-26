import type { Result } from "../error";
import type { HttpTransport } from "../transport";
import type { ServiceFavorite, ServiceFavoriteCreateParams } from "../types/company";

/** Favorite services and products of a company (`/companies/{companyId}/service-favorites`). */
export class ServiceFavoritesResource {
	constructor(private readonly http: HttpTransport) {}

	/** `kind: "product"` lists the product favorites; the default is the services. */
	list(
		companyId: string,
		params: { kind?: "service" | "product" } = {},
	): Promise<Result<ServiceFavorite[]>> {
		return this.http.request<ServiceFavorite[]>({
			method: "GET",
			path: `/companies/${encodeURIComponent(companyId)}/service-favorites`,
			query: { kind: params.kind },
		});
	}

	create(companyId: string, params: ServiceFavoriteCreateParams): Promise<Result<ServiceFavorite>> {
		return this.http.request<ServiceFavorite>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/service-favorites`,
			body: params,
		});
	}

	remove(companyId: string, favoriteId: string): Promise<Result<{ deleted: true }>> {
		return this.http.request<{ deleted: true }>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/service-favorites/${encodeURIComponent(favoriteId)}`,
		});
	}
}
