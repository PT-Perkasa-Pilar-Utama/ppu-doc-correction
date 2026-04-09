import * as ort from "onnxruntime-web";
import { BaseTextOrientService } from "../core/base-text-orient.service.js";
import { MODEL_URLS } from "../constants.js";
import type { TextOrientServiceOptions } from "../interface.js";
import { WebPlatformProvider } from "./platform.web.js";

const DEFAULT_WEB_SESSION: Record<string, unknown> = {
  executionProviders: ["wasm"],
  graphOptimizationLevel: "all",
};

/**
 * Self-contained browser service for classifying text line orientation.
 *
 * Handles model fetching and lazy initialization internally.
 * The model is fetched on the first call to `run()`.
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

    const buffer = await this.loadModel();
    const sessionOptions = this.options.session || DEFAULT_WEB_SESSION;
    this.session = await ort.InferenceSession.create(
      new Uint8Array(buffer),
      sessionOptions as ort.InferenceSession.SessionOptions,
    );

    this.log(
      `Model loaded\n\tinput: ${this.session.inputNames}\n\toutput: ${this.session.outputNames}`,
    );

    this.inner = new BaseTextOrientService(
      new WebPlatformProvider(),
      this.session,
      this.options.textOrient,
      this.options.debugging,
    );
  }

  private async loadModel(): Promise<ArrayBuffer> {
    if (this.options.model instanceof ArrayBuffer) return this.options.model;
    const url =
      typeof this.options.model === "string"
        ? this.options.model
        : MODEL_URLS.textOrient;
    this.log(`Fetching model from: ${url}`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch model from ${url}`);
    return response.arrayBuffer();
  }

  async run(
    ...args: Parameters<BaseTextOrientService["run"]>
  ): ReturnType<BaseTextOrientService["run"]> {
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
