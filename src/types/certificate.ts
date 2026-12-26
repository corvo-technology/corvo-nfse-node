import type {
	Certificate as CertificateSchema,
	ProxyCertificate as ProxyCertificateSchema,
	ReplacedProxyCertificate as ReplacedProxyCertificateSchema,
} from "./openapi";

/** `purpose: "proxy"` is an office certificate: its `companyId` is `null`. */
export type Certificate = CertificateSchema;

/** A certificate of the office mode, shared by many companies. */
export type ProxyCertificate = ProxyCertificateSchema;
/** Answer of `certificates.replaceOffice`: also how many companies moved. */
export type ReplacedProxyCertificate = ReplacedProxyCertificateSchema;

export interface CertificateUploadParams {
	file: Buffer | Uint8Array;
	fileName?: string;
	password: string;
}
