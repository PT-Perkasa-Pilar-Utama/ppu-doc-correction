import * as ort from "onnxruntime-web";
import type { CoreCanvas, PlatformProvider } from "../core/platform.js";

// Provide an intelligent default for ONNX WASM paths to avoid 404s on CDN or unbundled usage.
if (typeof window !== "undefined" && !ort.env.wasm.wasmPaths) {
  ort.env.wasm.wasmPaths =
    "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.2/dist/";
}

/**
 * PlatformProvider implementation for browser environments.
 */
export class WebPlatformProvider implements PlatformProvider<CoreCanvas> {
  public readonly pathSeparator = "/";
  public readonly ort = ort as PlatformProvider["ort"];

  public createCanvas(_width: number, _height: number): CoreCanvas {
    const canvas = document.createElement("canvas");
    canvas.width = _width;
    canvas.height = _height;
    canvas.getContext("2d", { willReadFrequently: true });
    return canvas as unknown as CoreCanvas;
  }

  public isCanvas(image: unknown): image is CoreCanvas {
    return !!(
      image instanceof HTMLCanvasElement ||
      (typeof OffscreenCanvas !== "undefined" &&
        image instanceof OffscreenCanvas) ||
      (image &&
        typeof (image as Record<string, unknown>).getContext === "function")
    );
  }

  public async loadResource(
    source: string | ArrayBuffer | undefined,
    defaultUrl: string,
  ): Promise<ArrayBuffer> {
    if (source instanceof ArrayBuffer) {
      return source;
    }

    const sourceToLoad = typeof source === "string" ? source : defaultUrl;

    const response = await fetch(sourceToLoad);
    if (!response.ok) {
      throw new Error(`Failed to fetch resource from ${sourceToLoad}`);
    }
    return response.arrayBuffer();
  }

  public async saveDebugImage(
    _canvas: CoreCanvas,
    _filename: string,
    _outputDir: string,
  ): Promise<void> {
    // No-op on the web since we cannot write to a local debug folder
    return Promise.resolve();
  }
}
