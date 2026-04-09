/**
 * @module
 *
 * Document correction for browsers and web environments.
 *
 * Three independent, lazy-loading services using `onnxruntime-web` (WASM):
 * - `DocOrientService` — document orientation classification
 * - `TextUnwarpService` — geometric document unwarping
 * - `TextOrientService` — text line orientation classification
 *
 * @example
 * ```ts
 * import { DocOrientService } from "ppu-doc-correction/web";
 *
 * const service = new DocOrientService();
 * const result = await service.run(canvas);
 * console.log(result.orientation);
 * await service.destroy();
 * ```
 */

export { DocOrientService } from "./doc-orient.service.web.js";
export { TextOrientService } from "./text-orient.service.web.js";
export { TextUnwarpService } from "./text-unwarp.service.web.js";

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
} from "../interface.js";

export {
  DEFAULT_DEBUGGING_OPTIONS,
  DEFAULT_DOC_ORIENT_OPTIONS,
  DEFAULT_SESSION_OPTIONS,
  DEFAULT_TEXT_ORIENT_OPTIONS,
  DEFAULT_TEXT_UNWARP_OPTIONS,
  MODEL_URLS,
} from "../constants.js";
