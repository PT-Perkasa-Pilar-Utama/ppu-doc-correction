import * as ort from "onnxruntime-node";
import { BaseTextUnwarpService } from "../core/base-text-unwarp.service.js";
import { MODEL_URLS, DEFAULT_SESSION_OPTIONS } from "../constants.js";
import type { TextUnwarpServiceOptions } from "../interface.js";
import { NodePlatformProvider } from "./platform.node.js";
import { loadResource, clearModelCache } from "./model-loader.js";

/**
 * Self-contained Node.js service for unwarping distorted document images.
 *
 * Handles model loading, caching, and lazy initialization internally.
 * The model is loaded on the first call to `run()`.
 *
 * @example
 * ```ts
 * const service = new TextUnwarpService();
 * const result = await service.run(imageBuffer);
 * // result.correctedImage contains the unwarped image
 * await service.destroy();
 * ```
 */
export class TextUnwarpService {
  private readonly options: TextUnwarpServiceOptions;
  private inner: BaseTextUnwarpService | null = null;
  private session: ort.InferenceSession | null = null;

  constructor(options: TextUnwarpServiceOptions = {}) {
    this.options = options;
  }

  private log(message: string): void {
    if (this.options.debugging?.verbose) {
      console.log(`[TextUnwarpService] ${message}`);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.inner) return;

    const buffer = await loadResource(
      this.options.model,
      MODEL_URLS.textUnwarp,
      (msg) => this.log(msg),
    );

    const sessionOptions = this.options.session || DEFAULT_SESSION_OPTIONS;
    this.session = await ort.InferenceSession.create(
      new Uint8Array(buffer),
      sessionOptions as ort.InferenceSession.SessionOptions,
    );

    this.log(
      `Model loaded\n\tinput: ${this.session.inputNames}\n\toutput: ${this.session.outputNames}`,
    );

    this.inner = new BaseTextUnwarpService(
      new NodePlatformProvider(),
      this.session,
      this.options.textUnwarp,
      this.options.debugging,
    );
  }

  /**
   * Unwarp a distorted document image.
   * Lazily loads the model on first call.
   */
  async run(
    ...args: Parameters<BaseTextUnwarpService["run"]>
  ): ReturnType<BaseTextUnwarpService["run"]> {
    await this.ensureSession();
    return this.inner!.run(...args);
  }

  /** Check if the model session has been loaded. */
  public isInitialized(): boolean {
    return this.session !== null;
  }

  /** Release the ONNX session and free resources. */
  public async destroy(): Promise<void> {
    await this.session?.release();
    this.session = null;
    this.inner = null;
  }

  /** Delete all locally cached ONNX model files. */
  public clearModelCache(): void {
    clearModelCache((msg) => this.log(msg));
  }
}
