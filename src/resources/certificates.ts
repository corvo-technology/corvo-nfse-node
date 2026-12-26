import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type {
	Certificate,
	CertificateUploadParams,
	ProxyCertificate,
	ReplacedProxyCertificate,
} from "../types/certificate";
import type { Paginated } from "../types/common";

export interface CertificateListParams {
	limit?: number;
	cursor?: string;
}

function certificateForm(params: CertificateUploadParams): FormData {
	const form = new FormData();
	form.append(
		"file",
		new Blob([params.file], { type: "application/x-pkcs12" }),
		params.fileName ?? "certificate.p12",
	);
	form.append("password", params.password);
	return form;
}

export class CertificatesResource {
	constructor(private readonly http: HttpTransport) {}

	async upload(companyId: string, params: CertificateUploadParams): Promise<Result<Certificate>> {
		return this.http.request<Certificate>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/certificates`,
			body: certificateForm(params),
		});
	}

	list(
		companyId: string,
		params: CertificateListParams = {},
	): Promise<Result<Paginated<Certificate>>> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.list<Certificate>(
			`/companies/${encodeURIComponent(companyId)}/certificates`,
			query,
			mapPlain,
		);
	}

	remove(companyId: string, certId: string): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/certificates/${encodeURIComponent(certId)}`,
		});
	}

	/** Office (proxy) certificates of the workspace, in the environment of the key. */
	listOffice(params: CertificateListParams = {}): Promise<Result<Paginated<ProxyCertificate>>> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.list<ProxyCertificate>("/certificates", query, mapPlain);
	}

	iterateOffice(
		params: CertificateListParams = {},
	): AsyncGenerator<ProxyCertificate, void, undefined> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.iterate<ProxyCertificate>("/certificates", query, mapPlain);
	}

	/** Upload the accountant's certificate (office mode). It is not tied to one company. */
	uploadOffice(params: CertificateUploadParams): Promise<Result<ProxyCertificate>> {
		return this.http.request<ProxyCertificate>({
			method: "POST",
			path: "/certificates",
			body: certificateForm(params),
		});
	}

	/** Replace an office certificate: every company using the old one moves to the new one. */
	replaceOffice(
		id: string,
		params: CertificateUploadParams,
	): Promise<Result<ReplacedProxyCertificate>> {
		return this.http.request<ReplacedProxyCertificate>({
			method: "POST",
			path: `/certificates/${encodeURIComponent(id)}/replace`,
			body: certificateForm(params),
		});
	}

	/** Refused with `409 ERROR_CERTIFICATE_IN_USE` while a company still issues with it. */
	removeOffice(id: string): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/certificates/${encodeURIComponent(id)}`,
		});
	}
}
