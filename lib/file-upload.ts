const WORKER_URL = "https://ia-upload.karthiktumala143.workers.dev/";
export const UPLOAD_ORIGIN = new URL(WORKER_URL).origin;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

function getMediaType(file: File): string {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "movies";
  return "texts";
}

export interface UploadResult {
  success: boolean;
  itemId: string;
  fileName: string;
  objectKey: string;
  publicUrl: string | null;
  sizeBytes: number;
  createdAt: string;
}

function mapWorkerResponse(data: {
  success: boolean;
  key: string;
  name: string;
  size: number;
  etag: string;
  url: string;
}): UploadResult {
  return {
    success: data.success,
    itemId: data.key,
    fileName: data.name,
    objectKey: data.key,
    publicUrl: data.url || null,
    sizeBytes: data.size,
    createdAt: new Date().toISOString(),
  };
}

export function validateFile(file: File): string | null {
  // Every file type is allowed. Text files use the fast path; anything else
  // is parsed by the sandbox, so the client must not reject uploads here.
  // Size is the only upload gate.
  if (file.size > MAX_FILE_SIZE) {
    return `File size exceeds 50 MB limit (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
  }
  return null;
}

export async function uploadFileToWorker(file: File): Promise<UploadResult> {
  const error = validateFile(file);
  if (error) throw new Error(error);

  const response = await fetch(WORKER_URL, {
    method: "PUT",
    headers: {
      "X-File-Name": file.name,
      "X-Media-Type": getMediaType(file),
      "Content-Type": file.type || "application/octet-stream",
    },
    body: file,
    signal: AbortSignal.timeout(15_000),
  });

  const data = (await response.json()) as {
    success: boolean;
    key: string;
    name: string;
    size: number;
    etag: string;
    url: string;
  };

  if (!response.ok || !data.success) {
    throw new Error((data as { error?: string }).error || "Upload failed");
  }

  return mapWorkerResponse(data);
}
