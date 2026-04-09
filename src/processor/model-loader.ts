import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import * as os from "os";
import * as path from "path";

const CACHE_DIR = path.join(os.homedir(), ".cache", "ppu-doc-correction");

/**
 * Fetch a resource from a URL and cache it locally.
 */
export async function fetchAndCache(
  url: string,
  log: (msg: string) => void,
): Promise<ArrayBuffer> {
  const fileName = path.basename(new URL(url).pathname);
  const cachePath = path.join(CACHE_DIR, fileName);

  if (existsSync(cachePath)) {
    log(`Loading cached resource from: ${cachePath}`);
    const buf = readFileSync(cachePath);
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }

  console.log(
    `Downloading resource: ${fileName}\n` +
      `                      Cached at: ${CACHE_DIR}`,
  );
  log(`Fetching resource from URL: ${url}`);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch resource from ${url}`);
  }
  if (!response.body) {
    throw new Error("Response body is null or undefined");
  }

  const contentLength = response.headers.get("Content-Length");
  const totalLength = contentLength ? parseInt(contentLength, 10) : 0;
  let receivedLength = 0;
  const chunks: Uint8Array[] = [];

  const reader = response.body.getReader();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    receivedLength += value.length;

    if (totalLength > 0) {
      const percentage = ((receivedLength / totalLength) * 100).toFixed(2);
      process.stdout.write(`\rDownloading... ${percentage}%`);
    }
  }
  process.stdout.write("\n");

  const buffer = new Uint8Array(receivedLength);
  let position = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, position);
    position += chunk.length;
  }

  log(`Caching resource to: ${cachePath}`);
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }
  writeFileSync(cachePath, Buffer.from(buffer));

  return buffer.buffer;
}

/**
 * Load a resource from a buffer, file path, URL, or default URL.
 */
export async function loadResource(
  source: string | ArrayBuffer | undefined,
  defaultUrl: string,
  log: (msg: string) => void,
): Promise<ArrayBuffer> {
  if (source instanceof ArrayBuffer) {
    log("Loading resource from ArrayBuffer");
    return source;
  }

  if (typeof source === "string") {
    if (source.startsWith("http")) {
      return fetchAndCache(source, log);
    } else {
      const resolvedPath = path.resolve(process.cwd(), source);
      log(`Loading resource from path: ${resolvedPath}`);
      const buf = readFileSync(resolvedPath);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    }
  }

  return fetchAndCache(defaultUrl, log);
}

/**
 * Delete all locally cached ONNX model files.
 */
export function clearModelCache(log: (msg: string) => void): void {
  const { rmSync } = require("fs");
  if (existsSync(CACHE_DIR)) {
    log(`Clearing model cache at: ${CACHE_DIR}`);
    rmSync(CACHE_DIR, { recursive: true, force: true });
    console.log(`Model cache cleared: ${CACHE_DIR}`);
  } else {
    log("Cache directory does not exist, nothing to clear.");
  }
}
