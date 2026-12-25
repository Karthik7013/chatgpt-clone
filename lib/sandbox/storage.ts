/**
 * Cloudflare R2 uploads for files generated inside the sandbox.
 *
 * R2 is S3-compatible, so we use @aws-sdk/client-s3 with the R2 endpoint.
 * Files live under `sandbox/` and expire in 7 days via a bucket lifecycle rule
 * (configured in the R2 dashboard, not here).
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { nanoid } from "nanoid";

import { classifyError, SandboxError } from "./errors";
import type { SandboxConfig } from "./types";

let client: S3Client | undefined;

function getClient(config: SandboxConfig): S3Client {
  if (client) return client;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey || !config.r2Bucket) {
    throw new SandboxError(
      "Cloudflare R2 is not configured (missing R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_BUCKET_NAME).",
      "STORAGE_ERROR",
    );
  }

  client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
  return client;
}

export interface UploadFileOptions {
  key: string;
  content: Buffer;
  contentType: string;
  config: SandboxConfig;
}

export function mimeTypeFor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    case "webp":
      return "image/webp";
    case "csv":
      return "text/csv";
    case "json":
      return "application/json";
    case "txt":
      return "text/plain";
    case "html":
      return "text/html";
    case "css":
      return "text/css";
    case "js":
      return "application/javascript";
    case "md":
      return "text/markdown";
    case "pdf":
      return "application/pdf";
    default:
      return "application/octet-stream";
  }
}

/**
 * Uploads a buffer to R2 and returns the public URL, or throws a
 * SandboxError (STORAGE_ERROR) on failure. Never returns a partial result.
 */
export async function uploadSandboxFile(
  config: SandboxConfig,
  filename: string,
  content: Buffer,
): Promise<{ key: string; url: string }> {
  try {
    const client = getClient(config);
    const id = nanoid(12);
    const key = `${config.r2Prefix}/${id}/${filename}`;

    await client.send(
      new PutObjectCommand({
        Bucket: config.r2Bucket,
        Key: key,
        Body: content,
        ContentType: mimeTypeFor(filename),
      }),
    );

    const url = config.r2PublicUrl
      ? `${config.r2PublicUrl.replace(/\/+$/, "")}/${key}`
      : `/${key}`;

    return { key, url };
  } catch (error) {
    throw classifyError(error);
  }
}

/**
 * Downloads an object from R2 (used for debugging/health checks).
 */
export async function downloadSandboxFile(
  config: SandboxConfig,
  key: string,
): Promise<Buffer | null> {
  try {
    const client = getClient(config);
    const res = await client.send(
      new GetObjectCommand({ Bucket: config.r2Bucket, Key: key }),
    );
    if (!res.Body) return null;
    return Buffer.from(await res.Body.transformToByteArray());
  } catch (error) {
    const classified = classifyError(error);
    // Object missing is not an upload failure; surface it as empty.
    if (classified.code === "UNKNOWN_ERROR" && /no such|not found|404/i.test(String(error))) {
      return null;
    }
    throw classified;
  }
}
