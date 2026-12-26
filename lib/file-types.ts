/**
 * Single source of truth for file routing: which files can be read as text
 * (fast path) and which must go through the sandbox parser.
 *
 * Upload (`lib/file-upload.ts`) allows every file up to the size limit. Text
 * files still use the fast path; everything else is routed to `run-code` with
 * `fileUrl` so the sandbox can extract its text.
 */

const TEXT_MIME_TYPES = new Set([
  "application/json",
  "application/xml",
  "application/javascript",
  "application/x-javascript",
  "application/typescript",
  "application/x-yaml",
  "application/yaml",
  "application/x-tex",
  "application/x-latex",
  "application/x-sh",
  "application/x-shellscript",
  "application/sql",
  "application/toml",
  "application/csv",
]);

/** Extensions we can decode as text. No binary office formats. */
export const TEXT_EXTENSIONS = [
  ".txt",
  ".md",
  ".csv",
  ".json",
  ".xml",
  ".html",
  ".css",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".java",
  ".c",
  ".cpp",
  ".rb",
  ".go",
  ".rs",
  ".sql",
  ".yaml",
  ".yml",
  ".toml",
  ".ini",
  ".cfg",
  ".log",
] as const;

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

/** Strips `; charset=...` params so exact matching works. */
export function normalizeMime(mediaType?: string): string {
  return (mediaType ?? "").split(";")[0].trim().toLowerCase();
}

export function isTextMime(mediaType?: string): boolean {
  const lower = normalizeMime(mediaType);
  if (!lower) return false;
  if (lower.startsWith("text/")) return true;
  return TEXT_MIME_TYPES.has(lower);
}

/**
 * True when the model can read the file: text MIME or a known text
 * extension. One gate for upload validation and server ingestion.
 */
export function isIngestibleFile(mediaType?: string, filename?: string): boolean {
  if (isTextMime(mediaType)) return true;
  if (filename) {
    return (TEXT_EXTENSIONS as readonly string[]).includes(getFileExtension(filename));
  }
  return false;
}

/** Extensions that are never text, even when a client sends a text MIME type. */
export const BINARY_EXTENSIONS: ReadonlySet<string> = new Set([
  ".pdf",
  ".doc",
  ".docx",
  ".odt",
  ".rtf",
  ".xls",
  ".xlsx",
  ".ods",
  ".ppt",
  ".pptx",
  ".odp",
  ".png",
  ".jpg",
  ".jpeg",
  ".jfif",
  ".gif",
  ".webp",
  ".bmp",
  ".dib",
  ".tif",
  ".tiff",
  ".heic",
  ".heif",
  ".avif",
  ".ico",
  ".icns",
  ".mp3",
  ".wav",
  ".ogg",
  ".oga",
  ".m4a",
  ".aac",
  ".flac",
  ".opus",
  ".wma",
  ".aiff",
  ".aif",
  ".mp4",
  ".m4v",
  ".mov",
  ".avi",
  ".mkv",
  ".webm",
  ".wmv",
  ".flv",
  ".mpeg",
  ".mpg",
  ".3gp",
  ".zip",
  ".rar",
  ".7z",
  ".tar",
  ".gz",
  ".tgz",
  ".bz2",
  ".xz",
  ".zst",
  ".iso",
  ".dmg",
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".bin",
  ".dat",
  ".db",
  ".sqlite",
  ".sqlite3",
  ".mdb",
  ".epub",
  ".mobi",
  ".azw",
  ".azw3",
  ".pages",
  ".key",
  ".numbers",
  ".ttf",
  ".otf",
  ".woff",
  ".woff2",
  ".eot",
  ".ps",
  ".eps",
  ".xps",
  ".vsd",
  ".vsdx",
  ".msg",
  ".jar",
  ".apk",
  ".ipa",
  ".deb",
  ".rpm",
  ".msi",
]);

export function isBinaryFile(mediaType?: string, filename?: string): boolean {
  if (filename) {
    const extension = getFileExtension(filename);
    if (BINARY_EXTENSIONS.has(extension)) return true;
    if ((TEXT_EXTENSIONS as readonly string[]).includes(extension)) return false;
  }
  return !isIngestibleFile(mediaType, filename);
}
