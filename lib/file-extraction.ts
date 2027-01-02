import type { SandboxRunResult } from "@/lib/sandbox/types";
import { normalizeMime } from "@/lib/file-types";

export const EXTRACTED_FILE_PATH = "/vercel/sandbox/extracted.txt";
const TRUNCATION_MARKER = "… (output truncated)";

/**
 * Builds the Python program the runner executes for a binary attachment.
 *
 * The program reads /vercel/sandbox/input.bin, writes its full output to
 * /vercel/sandbox/extracted.txt when that output exceeds 9,500 characters (so
 * the runner can collect and upload it instead of losing it to stdout
 * truncation), and prints the extracted text to stdout.
 *
 * Parsing is stdlib-first so it works on the base sandbox image. pypdf and
 * Pillow are installed on demand when missing; pdfplumber/PyPDF2/python-docx
 * and pytesseract are used when present. OCR additionally needs the tesseract
 * binary, which the base image does not include.
 */
export function buildExtractionScript(filename: string, mediaType?: string): string {
  const name = JSON.stringify(filename || "input.bin");
  const mime = JSON.stringify(normalizeMime(mediaType));

  return String.raw`
import io
import os
import re
import shutil
import subprocess
import sys
import tarfile
import zipfile
import zlib
import struct

SOURCE = "/vercel/sandbox/input.bin"
OUTPUT = "/vercel/sandbox/extracted.txt"
NAME = ${name}
MIME = ${mime}
EXT = os.path.splitext(NAME)[1].lower()

IMAGE_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".jfif", ".gif", ".webp", ".bmp", ".dib",
    ".tif", ".tiff", ".heic", ".heif", ".avif", ".ico", ".icns",
}

MEDIA_EXTENSIONS = {
    ".mp3", ".wav", ".ogg", ".oga", ".m4a", ".aac", ".flac", ".opus",
    ".wma", ".aiff", ".aif", ".mp4", ".m4v", ".mov", ".avi", ".mkv",
    ".webm", ".wmv", ".flv", ".mpeg", ".mpg", ".3gp",
}

ARCHIVE_EXTENSIONS = {
    ".zip", ".rar", ".7z", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".zst",
    ".iso", ".dmg", ".epub", ".jar", ".apk", ".ipa", ".deb", ".rpm",
}

parts = []


def add(text):
    parts.append(text)


def finish(text):
    if len(text) > 9500:
        try:
            with open(OUTPUT, "w", encoding="utf-8", errors="replace") as handle:
                handle.write(text)
        except Exception:
            pass
    sys.stdout.write(text)


def run(command, timeout=15):
    try:
        result = subprocess.run(
            command, capture_output=True, timeout=timeout, check=False
        )
        if result.returncode == 0:
            return result.stdout.decode("utf-8", errors="replace")
    except Exception:
        pass
    return ""


def ensure(module_name, pip_spec=None):
    try:
        return __import__(module_name)
    except Exception:
        pass
    if pip_spec:
        try:
            subprocess.run(
                [sys.executable, "-m", "pip", "install", "--quiet", pip_spec],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=20,
                check=False,
            )
            return __import__(module_name)
        except Exception:
            return None
    return None


def hex_preview(data, limit=4096):
    head = data[:limit]
    lines = []
    for offset in range(0, len(head), 16):
        chunk = head[offset:offset + 16]
        hex_part = " ".join(f"{byte:02x}" for byte in chunk)
        ascii_part = "".join(
            chr(byte) if 32 <= byte < 127 else "." for byte in chunk
        )
        lines.append(f"{offset:08x}  {hex_part:<47}  {ascii_part}")
    return "\n".join(lines)


def strings_preview(data, limit=4000):
    found = re.findall(rb"[\x20-\x7e]{4,}", data[:200000])
    return "\n".join(item.decode("latin-1") for item in found[:limit])


def decode_member(raw):
    for encoding in ("utf-8", "utf-16", "latin-1"):
        try:
            text = raw.decode(encoding)
        except Exception:
            continue
        if encoding == "latin-1":
            printable = (
                sum(
                    1
                    for char in text
                    if char.isprintable() or char in "\r\n\t"
                )
                / max(len(text), 1)
            )
            if printable < 0.9:
                continue
        return text
    return None


def pdf_streams(data):
    for match in re.finditer(rb"stream\r?\n", data):
        start = match.end()
        end = data.find(b"endstream", start)
        if end == -1:
            continue
        raw = data[start:end]
        try:
            yield zlib.decompress(raw)
        except Exception:
            yield raw


def pdf_unescape(value):
    out = []
    index = 0
    mapping = {
        "n": "\n",
        "r": "\r",
        "t": "\t",
        "b": "\b",
        "f": "\f",
        "(": "(",
        ")": ")",
        "\\": "\\",
    }
    while index < len(value):
        char = value[index]
        if char != "\\":
            out.append(char)
            index += 1
            continue
        index += 1
        if index >= len(value):
            break
        escaped = value[index]
        if escaped in mapping:
            out.append(mapping[escaped])
            index += 1
        elif escaped.isdigit():
            digits = ""
            while (
                index < len(value)
                and len(digits) < 3
                and value[index] in "01234567"
            ):
                digits += value[index]
                index += 1
            out.append(chr(int(digits, 8)))
        else:
            out.append(escaped)
            index += 1
    return "".join(out)


def pdf_text_from_stream(stream):
    texts = []
    for match in re.finditer(
        rb"((?:\\.|[^\\()])*)\)\s*Tj", stream, re.S
    ):
        texts.append(
            pdf_unescape(
                match.group(1).decode("latin-1", errors="replace")
            )
        )
    for match in re.finditer(rb"\[(.*?)\]\s*TJ", stream, re.S):
        pieces = re.findall(
            rb"\((?:\\.|[^\\()])*\)", match.group(1), re.S
        )
        texts.append(
            "".join(
                pdf_unescape(
                    piece.decode("latin-1", errors="replace")
                )
                for piece in pieces
            )
        )
    return "\n".join(text for text in texts if text.strip())


def extract_pdf_stdlib(data):
    chunks = []
    for stream in pdf_streams(data):
        text = pdf_text_from_stream(stream)
        if text.strip():
            chunks.append(text)
    return "\n".join(chunks)


def extract_pdf(data):
    pdfplumber = ensure("pdfplumber")
    if pdfplumber is not None:
        try:
            import pdfplumber as pl

            text = "\f".join(
                f"[Page {index + 1}]\n{page.extract_text() or ''}"
                for index, page in enumerate(pl.open(io.BytesIO(data)).pages)
            )
            if text.strip():
                return text
        except Exception:
            pass
    pypdf = ensure("pypdf", "pypdf")
    if pypdf is not None:
        try:
            from pypdf import PdfReader

            text = "\f".join(
                f"[Page {index + 1}]\n{page.extract_text() or ''}"
                for index, page in enumerate(PdfReader(io.BytesIO(data)).pages)
            )
            if text.strip():
                return text
        except Exception:
            pass
    PyPDF2 = ensure("PyPDF2")
    if PyPDF2 is not None:
        try:
            from PyPDF2 import PdfReader

            text = "\f".join(
                f"[Page {index + 1}]\n{page.extract_text() or ''}"
                for index, page in enumerate(PdfReader(io.BytesIO(data)).pages)
            )
            if text.strip():
                return text
        except Exception:
            pass
    return extract_pdf_stdlib(data)


def xml_to_text(xml):
    text = xml.decode("utf-8", errors="replace")
    text = re.sub(r"<(?:w|a|text):p[ >]", "\n", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\r?\n\s*\r?\n", "\n", text)
    return text.strip()


def extract_zip_xml(data, select):
    chunks = []
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            for name in select(archive.namelist()):
                try:
                    chunks.append(xml_to_text(archive.read(name)))
                except Exception:
                    continue
    except Exception:
        pass
    return "\n".join(chunk for chunk in chunks if chunk.strip())


def extract_docx(data):
    document = ensure("docx", "python-docx")
    if document is not None:
        try:
            from docx import Document

            doc = Document(io.BytesIO(data))
            text = "\n".join(
                paragraph.text for paragraph in doc.paragraphs
            )
            if text.strip():
                return text
        except Exception:
            pass

    def select(names):
        return [
            name
            for name in names
            if name.startswith("word/")
            and name.endswith(".xml")
            and (
                name == "word/document.xml"
                or name.startswith(
                    (
                        "word/header",
                        "word/footer",
                        "word/footnotes",
                        "word/endnotes",
                    )
                )
            )
        ]

    return extract_zip_xml(data, select)


def extract_odt(data):
    return extract_zip_xml(
        data,
        lambda names: [name for name in names if name in ("content.xml", "meta.xml")],
    )


def extract_pptx(data):
    sections = []
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names = sorted(
                name
                for name in archive.namelist()
                if name.endswith(".xml")
                and (
                    name.startswith("ppt/slides/slide")
                    or name.startswith("ppt/notesSlides/notesSlide")
                )
            )
            for name in names:
                try:
                    sections.append(
                        f"[Slide {os.path.basename(name)}]\n"
                        + xml_to_text(archive.read(name))
                    )
                except Exception:
                    continue
    except Exception:
        pass
    return "\f".join(sections)


def extract_xlsx(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            shared = []
            if "xl/sharedStrings.xml" in archive.namelist():
                root = archive.read("xl/sharedStrings.xml").decode(
                    "utf-8", errors="replace"
                )
                for item in re.findall(r"<si[ >].*?</si>", root, re.S):
                    shared.append(
                        "".join(
                            re.findall(r"<t[^>]*>(.*?)</t>", item, re.S)
                        )
                    )
            sheets = []
            names = sorted(archive.namelist())
            for name in names:
                if not (
                    name.startswith("xl/worksheets/sheet")
                    and name.endswith(".xml")
                ):
                    continue
                root = archive.read(name).decode("utf-8", errors="replace")
                rows = re.findall(r"<row\b[^>]*>.*?</row>", root, re.S)
                row_text = []
                for row in rows:
                    cells = []
                    for cell in re.findall(r"<c[ >].*?</c>", row, re.S):
                        kind = re.search(r't="([^"]+)"', cell)
                        value = re.search(r"<v>(.*?)</v>", cell, re.S)
                        inline = re.search(
                            r"<is>.*?<t[^>]*>(.*?)</t>", cell, re.S
                        )
                        if kind and kind.group(1) == "s" and value:
                            index = int(value.group(1))
                            cells.append(
                                shared[index] if index < len(shared) else ""
                            )
                        elif inline:
                            cells.append(inline.group(1))
                        elif value:
                            cells.append(value.group(1))
                    row_text.append(" | ".join(cells))
                sheets.append(
                    f"[Worksheet {os.path.basename(name)}]\n"
                    + "\n".join(row_text)
                )
            return "\f".join(sheets)
    except Exception:
        return ""


def extract_rtf(data):
    text = data.decode("latin-1", errors="replace")
    text = re.sub(r"\\par[d]?\b", "\n", text)
    text = re.sub(
        r"\\'[0-9a-fA-F]{2}",
        lambda match: chr(int(match.group(1), 16)),
        text,
    )
    text = re.sub(r"\\[a-zA-Z]+-?\d* ?", "", text)
    text = re.sub(r"[{}]", "", text)
    return text.strip()


def extract_legacy(data):
    for command in (["antiword", SOURCE], ["catdoc", SOURCE]):
        output = run(command, timeout=20)
        if output.strip():
            return output
    if shutil.which("soffice"):
        run(
            [
                "soffice",
                "--headless",
                "--convert-to",
                "txt:Text",
                "--outdir",
                "/tmp",
                SOURCE,
            ],
            timeout=30,
        )
        converted = os.path.join(
            "/tmp", os.path.splitext(os.path.basename(SOURCE))[0] + ".txt"
        )
        if os.path.exists(converted):
            try:
                with open(converted, encoding="utf-8", errors="replace") as handle:
                    return handle.read()
            except Exception:
                pass
    return (
        "[Legacy binary office format: no converter is installed.]\n"
        + hex_preview(data[:4096])
    )


def image_dimensions(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n") and len(data) >= 24:
        return struct.unpack(">II", data[16:24])
    if data.startswith(b"\xff\xd8"):
        index = 2
        while index < len(data) - 9:
            if data[index] != 0xFF:
                index += 1
                continue
            marker = data[index + 1]
            if marker in (
                0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF,
            ):
                height, width = struct.unpack(">HH", data[index + 5:index + 9])
                return width, height
            length = struct.unpack(">H", data[index + 2:index + 4])[0]
            if length < 2:
                break
            index += 2 + length
    if data.startswith(b"GIF87a") or data.startswith(b"GIF89a"):
        width, height = struct.unpack("<HH", data[6:10])
        return width, height
    if data.startswith(b"BM") and len(data) >= 26:
        width, height = struct.unpack("<ii", data[18:26])
        return abs(width), abs(height)
    return None


def extract_image(data):
    pil = ensure("PIL", "pillow")
    image = None
    meta = ""
    if pil is not None:
        try:
            from PIL import Image

            image = Image.open(io.BytesIO(data))
            image.load()
            meta = (
                f"Format: {image.format} | Size: {image.width}x{image.height}"
                f" | Mode: {image.mode}\n"
            )
        except Exception:
            image = None
            meta = ""
    if image is not None:
        try:
            import pytesseract

            try:
                text = pytesseract.image_to_string(image)
                if text.strip():
                    return meta + "\n" + text.strip()
                return meta + "\n[No text detected by OCR]"
            except Exception:
                return (
                    meta
                    + "\n[OCR unavailable: pytesseract or the tesseract "
                    "binary is not installed]"
                )
        except Exception:
            return meta + "\n[OCR unavailable: pytesseract is not installed]"
    dimensions = image_dimensions(data)
    if dimensions:
        return (
            f"Image dimensions: {dimensions[0]}x{dimensions[1]}\n"
            "[OCR unavailable: Pillow/pytesseract are not installed "
            "and could not be installed]"
        )
    return "[Image could not be parsed by a standard library.]\n" + hex_preview(data)


def extract_media(data):
    if shutil.which("ffprobe"):
        info = run(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_format",
                "-show_streams",
                "-of",
                "json",
                SOURCE,
            ],
            timeout=15,
        )
        if info.strip():
            return "[Media metadata]\n" + info
    return (
        "[Audio/video: speech transcription is not performed and no "
        "ffprobe/ffmpeg is available.]\n" + hex_preview(data[:4096])
    )


def extract_zip(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            chunks = []
            for info in archive.infolist():
                if info.is_dir() or info.file_size > 2 * 1024 * 1024:
                    continue
                try:
                    raw = archive.read(info)
                except Exception:
                    continue
                text = decode_member(raw)
                if text is not None:
                    chunks.append(
                        f"--- {info.filename} ---\n{text}\n--- End of file ---"
                    )
                else:
                    chunks.append(
                        f"[{info.filename} ({info.file_size} bytes, binary)]"
                    )
            return "\n".join(chunks)
    except Exception:
        return ""


def extract_tar(data):
    lower = NAME.lower()
    if lower.endswith(".tar.gz") or lower.endswith(".tgz"):
        mode = "r:gz"
    elif lower.endswith(".tar.bz2") or lower.endswith(".tbz2"):
        mode = "r:bz2"
    elif lower.endswith(".tar.xz") or lower.endswith(".txz"):
        mode = "r:xz"
    else:
        mode = "r:*"
    try:
        with tarfile.open(fileobj=io.BytesIO(data), mode=mode) as archive:
            chunks = []
            for info in archive.getmembers():
                if not info.isfile() or info.size > 2 * 1024 * 1024:
                    continue
                try:
                    raw = archive.extractfile(info).read()
                except Exception:
                    continue
                text = decode_member(raw)
                if text is not None:
                    chunks.append(
                        f"--- {info.name} ---\n{text}\n--- End of file ---"
                    )
                else:
                    chunks.append(
                        f"[{info.name} ({info.size} bytes, binary)]"
                    )
            return "\n".join(chunks)
    except Exception:
        return ""


def extract_archive(data):
    if EXT == ".zip":
        return extract_zip(data)
    if EXT in (".tar", ".tgz", ".gz", ".bz2", ".xz", ".zst") or ".tar." in NAME.lower():
        return extract_tar(data)
    if shutil.which("bsdtar"):
        output = run(["bsdtar", "-xOf", SOURCE], timeout=20)
        if output.strip():
            return output
    if shutil.which("7z"):
        listing = run(["7z", "l", "-ba", SOURCE], timeout=15)
        if listing.strip():
            return "[Archive listing]\n" + listing
    return "[Archive could not be extracted.]\n" + hex_preview(data[:2048])


def extract_generic(data):
    text = decode_member(data)
    if text is not None:
        return text
    return (
        "[No text extractor is available for this file type.]\n"
        + hex_preview(data[:4096])
        + "\n\nStrings preview:\n"
        + strings_preview(data)
    )


def main():
    with open(SOURCE, "rb") as handle:
        data = handle.read()
    if EXT == ".pdf":
        text = extract_pdf(data)
    elif EXT == ".docx":
        text = extract_docx(data)
    elif EXT == ".odt":
        text = extract_odt(data)
    elif EXT == ".pptx":
        text = extract_pptx(data)
    elif EXT == ".xlsx":
        text = extract_xlsx(data)
    elif EXT in (".doc", ".xls", ".ppt"):
        text = extract_legacy(data)
    elif EXT == ".rtf":
        text = extract_rtf(data)
    elif EXT in IMAGE_EXTENSIONS:
        text = extract_image(data)
    elif EXT in MEDIA_EXTENSIONS:
        text = extract_media(data)
    elif EXT in ARCHIVE_EXTENSIONS or ".tar." in NAME.lower():
        text = extract_archive(data)
    else:
        text = extract_generic(data)
    if not text.strip():
        text = "[No text could be extracted from this file.]\n" + hex_preview(
            data[:2048]
        )
    finish(text)


main()
`;
}

export function formatExtractionResult(
  result: SandboxRunResult,
  filename: string,
  fileUrl?: string,
): string {
  const header = `--- File: ${filename} ---`;
  const footer = "--- End of file ---";
  const retryHint = fileUrl
    ? `\n[You can retry with run_code using fileUrl: "${fileUrl}" and extraction code for this file type.]`
    : "";

  if (!result.success) {
    const detail = result.stderr?.trim() || result.error || "Unknown error";
    return `${header}\n[Failed to extract text: ${detail}]${retryHint}\n${footer}`;
  }

  let text = result.stdout ?? "";
  const truncated = text.endsWith(TRUNCATION_MARKER);
  if (truncated) {
    text = text.slice(0, -TRUNCATION_MARKER.length);
  }

  const collected = result.files?.find(
    (file) => file.path === EXTRACTED_FILE_PATH,
  );

  if (truncated) {
    const note = collected
      ? `\n\n[Extracted text continues in a file: ${collected.url}]`
      : "\n\n[Extracted text was truncated at 10,000 characters and the full text was too large to attach as a file.]";
    text = `${text.trimEnd()}${note}`;
  }

  if (!text.trim()) {
    return `${header}\n[No text could be extracted from this file.]${retryHint}\n${footer}`;
  }

  return `${header}\n${text.trimEnd()}\n${footer}`;
}