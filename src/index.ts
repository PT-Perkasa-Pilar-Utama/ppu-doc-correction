/**
 * @module
 *
 * Blazing-fast document correction for Node.js and Bun.
 *
 * Three independent, lazy-loading services for document image correction:
 * - `DocOrientService` — document orientation classification (0/90/180/270)
 * - `TextUnwarpService` — geometric document unwarping (UVDoc)
 * - `TextOrientService` — text line orientation classification (0/180)
 *
 * @example
 * ```ts
 * import { DocOrientService } from "ppu-doc-correction";
 *
 * const service = new DocOrientService();
 * const result = await service.run(imageBuffer);
 * console.log(result.orientation); // 0, 90, 180, 270
 * await service.destroy();
 * ```
 */

export { DocOrientService } from "./processor/doc-orient.service.js";
export { TextOrientService } from "./processor/text-orient.service.js";
export { TextUnwarpService } from "./processor/text-unwarp.service.js";

export type {
  DebuggingOptions,
  DocOrientation,
  DocOrientOptions,
  DocOrientResult,
  DocOrientServiceOptions,
  SessionOptions,
  TextOrientation,
  TextOrientOptions,
  TextOrientResult,
  TextOrientServiceOptions,
  TextUnwarpOptions,
  TextUnwarpResult,
  TextUnwarpServiceOptions,
} from "./interface.js";

export {
  DEFAULT_DEBUGGING_OPTIONS,
  DEFAULT_DOC_ORIENT_OPTIONS,
  DEFAULT_SESSION_OPTIONS,
  DEFAULT_TEXT_ORIENT_OPTIONS,
  DEFAULT_TEXT_UNWARP_OPTIONS,
  MODEL_BASE_URL,
  MODEL_URLS,
} from "./constants.js";
