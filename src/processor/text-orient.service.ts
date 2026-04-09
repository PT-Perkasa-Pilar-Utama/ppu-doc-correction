import * as ort from "onnxruntime-node";
import { BaseTextOrientService } from "../core/base-text-orient.service.js";
import { MODEL_URLS, DEFAULT_SESSION_OPTIONS } from "../constants.js";
import type { TextOrientServiceOptions } from "../interface.js";
import { NodePlatformProvider } from "./platform.node.js";
import { loadResource, clearModelCache } from "./model-loader.js";

/**
 * Self-contained Node.js service for classifying text line orientation.
 *
 * Handles model loading, caching, and lazy initialization internally.
 * The model is loaded on the first call to `run()`.
 *
 * @example
 * ```ts
 * const service = new TextOrientService();
 * const result = await service.run(imageBuffer);
 * console.log(result.orientation); // 0 or 180
 * await service.destroy();
 * ```
 */
export class TextOrientService {
  private readonly options: TextOrientServiceOptions;
  private inner: BaseTextOrientService | null = null;
  private session: ort.InferenceSession | null = null;

  constructor(options: TextOrientServiceOptions = {}) {
    this.options = options;
  }

  private log(message: string): void {
    if (this.options.debugging?.verbose) {
      console.log(`[TextOrientService] ${message}`);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.inner) return;

    const buffer = await loadResource(
      this.options.model,
      MODEL_URLS.textOrient,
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

    this.inner = new BaseTextOrientService(
      new NodePlatformProvider(),
      this.session,
      this.options.textOrient,
      this.options.debugging,
    );
  }

  /**
   * Classify the orientation of a text line image.
   * Lazily loads the model on first call.
   */
  async run(
    ...args: Parameters<BaseTextOrientService["run"]>
  ): ReturnType<BaseTextOrientService["run"]> {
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
