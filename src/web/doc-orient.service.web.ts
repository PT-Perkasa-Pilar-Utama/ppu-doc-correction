import * as ort from "onnxruntime-web";
import { BaseDocOrientService } from "../core/base-doc-orient.service.js";
import { MODEL_URLS } from "../constants.js";
import type { DocOrientServiceOptions } from "../interface.js";
import { WebPlatformProvider } from "./platform.web.js";

const DEFAULT_WEB_SESSION: Record<string, unknown> = {
  executionProviders: ["wasm"],
  graphOptimizationLevel: "all",
};

/**
 * Self-contained browser service for classifying document image orientation.
 *
 * Handles model fetching and lazy initialization internally.
 * The model is fetched on the first call to `run()`.
 */
export class DocOrientService {
  private readonly options: DocOrientServiceOptions;
  private inner: BaseDocOrientService | null = null;
  private session: ort.InferenceSession | null = null;

  constructor(options: DocOrientServiceOptions = {}) {
    this.options = options;
  }

  private log(message: string): void {
    if (this.options.debugging?.verbose) {
      console.log(`[DocOrientService] ${message}`);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.inner) return;

    const buffer = await this.loadModel();
    const sessionOptions = this.options.session || DEFAULT_WEB_SESSION;
    this.session = await ort.InferenceSession.create(
      new Uint8Array(buffer),
      sessionOptions as ort.InferenceSession.SessionOptions,
    );

    this.log(
      `Model loaded\n\tinput: ${this.session.inputNames}\n\toutput: ${this.session.outputNames}`,
    );

    this.inner = new BaseDocOrientService(
      new WebPlatformProvider(),
      this.session,
      this.options.docOrient,
      this.options.debugging,
    );
  }

  private async loadModel(): Promise<ArrayBuffer> {
    if (this.options.model instanceof ArrayBuffer) return this.options.model;
    const url =
      typeof this.options.model === "string"
        ? this.options.model
        : MODEL_URLS.docOrient;
    this.log(`Fetching model from: ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch model from ${url}`);
    return response.arrayBuffer();
  }

  async run(
    ...args: Parameters<BaseDocOrientService["run"]>
  ): ReturnType<BaseDocOrientService["run"]> {
    await this.ensureSession();
    return this.inner!.run(...args);
  }

  public isInitialized(): boolean {
    return this.session !== null;
  }

  public async destroy(): Promise<void> {
    await this.session?.release();
    this.session = null;
    this.inner = null;
  }
}
