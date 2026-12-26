import type { Result } from "../error";
import { type HttpTransport, type Query, mapPlain } from "../transport";
import type {
	Certificate,
	CertificateUploadParams,
	ProxyCertificate,
	ReplacedProxyCertificate,
} from "../types/certificate";
import type { CallOptions, Paginated } from "../types/common";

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

	async upload(
		companyId: string,
		params: CertificateUploadParams,
		options: CallOptions = {},
	): Promise<Result<Certificate>> {
		return this.http.request<Certificate>({
			method: "POST",
			path: `/companies/${encodeURIComponent(companyId)}/certificates`,
			body: certificateForm(params),
			workspaceId: options.workspaceId,
		});
	}

	list(
		companyId: string,
		params: CertificateListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<Certificate>>> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.list<Certificate>(
			`/companies/${encodeURIComponent(companyId)}/certificates`,
			query,
			mapPlain,
			options.workspaceId,
		);
	}

	remove(companyId: string, certId: string, options: CallOptions = {}): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/companies/${encodeURIComponent(companyId)}/certificates/${encodeURIComponent(certId)}`,
			workspaceId: options.workspaceId,
		});
	}

	/** Office (proxy) certificates of the workspace, in the environment of the key. */
	listOffice(
		params: CertificateListParams = {},
		options: CallOptions = {},
	): Promise<Result<Paginated<ProxyCertificate>>> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.list<ProxyCertificate>("/certificates", query, mapPlain, options.workspaceId);
	}

	iterateOffice(
		params: CertificateListParams = {},
		options: CallOptions = {},
	): AsyncGenerator<ProxyCertificate, void, undefined> {
		const query: Query = { limit: params.limit, cursor: params.cursor };
		return this.http.iterate<ProxyCertificate>(
			"/certificates",
			query,
			mapPlain,
			options.workspaceId,
		);
	}

	/** Upload the accountant's certificate (office mode). It is not tied to one company. */
	uploadOffice(
		params: CertificateUploadParams,
		options: CallOptions = {},
	): Promise<Result<ProxyCertificate>> {
		return this.http.request<ProxyCertificate>({
			method: "POST",
			path: "/certificates",
			body: certificateForm(params),
			workspaceId: options.workspaceId,
		});
	}

	/** Replace an office certificate: every company using the old one moves to the new one. */
	replaceOffice(
		id: string,
		params: CertificateUploadParams,
		options: CallOptions = {},
	): Promise<Result<ReplacedProxyCertificate>> {
		return this.http.request<ReplacedProxyCertificate>({
			method: "POST",
			path: `/certificates/${encodeURIComponent(id)}/replace`,
			body: certificateForm(params),
			workspaceId: options.workspaceId,
		});
	}

	/** Refused with `409 ERROR_CERTIFICATE_IN_USE` while a company still issues with it. */
	removeOffice(id: string, options: CallOptions = {}): Promise<Result<null>> {
		return this.http.request<null>({
			method: "DELETE",
			path: `/certificates/${encodeURIComponent(id)}`,
			workspaceId: options.workspaceId,
		});
	}
}
