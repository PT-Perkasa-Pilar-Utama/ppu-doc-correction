import type { InferenceSession } from "onnxruntime-common";
import { CanvasProcessor } from "ppu-ocv/canvas";
import {
  DEFAULT_DEBUGGING_OPTIONS,
  DEFAULT_TEXT_UNWARP_OPTIONS,
} from "../constants.js";
import type {
  DebuggingOptions,
  TextUnwarpOptions,
  TextUnwarpResult,
} from "../interface.js";
import type { CoreCanvas, PlatformProvider } from "./platform.js";

const NUM_CHANNELS = 3;

/**
 * Platform-agnostic service for removing warping and distortion from document images.
 *
 * Uses the UVDoc model to perform geometric correction, transforming
 * warped document photos into flat, readable images.
 */
export class BaseTextUnwarpService {
  protected readonly options: TextUnwarpOptions;
  protected readonly debugging: DebuggingOptions;
  protected readonly session: InferenceSession;
  protected readonly platform: PlatformProvider;

  constructor(
    platform: PlatformProvider,
    session: InferenceSession,
    options: Partial<TextUnwarpOptions> = {},
    debugging: Partial<DebuggingOptions> = {},
  ) {
    this.platform = platform;
    this.session = session;
    this.options = { ...DEFAULT_TEXT_UNWARP_OPTIONS, ...options };
    this.debugging = { ...DEFAULT_DEBUGGING_OPTIONS, ...debugging };
  }

  protected log(message: string): void {
    if (this.debugging.verbose) {
      console.log(`[TextUnwarpService] ${message}`);
    }
  }

  /**
   * Unwarp a distorted document image.
   * @param image - Source image as ArrayBuffer or platform-specific Canvas.
   */
  async run(image: ArrayBuffer | CoreCanvas): Promise<TextUnwarpResult> {
    this.log("Starting text image unwarping");

    const canvas = this.platform.isCanvas(image)
      ? image
      : await CanvasProcessor.prepareCanvas(image);

    const originalWidth = canvas.width;
    const originalHeight = canvas.height;

    const tensor = this.preprocess(canvas);
    const outputData = await this.runInference(
      tensor,
      canvas.width,
      canvas.height,
    );

    const correctedCanvas = this.postprocess(
      outputData.data,
      outputData.width,
      outputData.height,
    );

    let finalCanvas = correctedCanvas;
    if (
      this.options.preserveDimensions &&
      (correctedCanvas.width !== originalWidth ||
        correctedCanvas.height !== originalHeight)
    ) {
      finalCanvas = new CanvasProcessor(correctedCanvas)
        .resize({ width: originalWidth, height: originalHeight })
        .toCanvas() as CoreCanvas;
    }

    const correctedImage = await CanvasProcessor.prepareBuffer(finalCanvas);

    if (this.debugging.debug && this.debugging.debugFolder) {
      await this.platform.saveDebugImage(
        finalCanvas,
        "text-unwarp-corrected",
        this.debugging.debugFolder,
      );
      this.log(
        `Debug image saved to: ${this.debugging.debugFolder}/text-unwarp-corrected`,
      );
    }

    this.log(
      `Unwarping complete: ${originalWidth}x${originalHeight} -> ${finalCanvas.width}x${finalCanvas.height}`,
    );

    return { correctedImage };
  }

  /**
   * Normalize image to [0,1] float32 and convert HWC to CHW layout.
   */
  private preprocess(canvas: CoreCanvas): Float32Array {
    const { width, height } = canvas;
    const ctx = canvas.getContext("2d");
    const imageData = ctx.getImageData(0, 0, width, height);
    const rgbaData = imageData.data;

    const tensor = new Float32Array(NUM_CHANNELS * height * width);

    for (let h = 0; h < height; h++) {
      for (let w = 0; w < width; w++) {
        const rgbaIdx = (h * width + w) * 4;
        const tensorBaseIdx = h * width + w;

        for (let c = 0; c < NUM_CHANNELS; c++) {
          tensor[c * height * width + tensorBaseIdx] =
            rgbaData[rgbaIdx + c]! / 255.0;
        }
      }
    }

    this.log(`Preprocessed: ${width}x${height}, tensor size: ${tensor.length}`);
    return tensor;
  }

  /**
   * Run UVDoc ONNX inference.
   */
  private async runInference(
    tensor: Float32Array,
    width: number,
    height: number,
  ): Promise<{ data: Float32Array; width: number; height: number }> {
    let inputTensor: InstanceType<typeof this.platform.ort.Tensor> | undefined;

    try {
      this.log(
        `Running inference with input shape: [1, ${NUM_CHANNELS}, ${height}, ${width}]`,
      );

      inputTensor = new this.platform.ort.Tensor("float32", tensor, [
        1,
        NUM_CHANNELS,
        height,
        width,
      ]);

      const feeds = { image: inputTensor };
      const results = await this.session.run(feeds);
      const outputName = this.session.outputNames[0] || "fetch_name_0";
      const outputTensor = results[outputName];

      if (!outputTensor) {
        throw new Error(`Output tensor '${outputName}' not found in results`);
      }

      const dims = outputTensor.dims;
      const outHeight = dims[2] as number;
      const outWidth = dims[3] as number;

      this.log(`Inference complete, output shape: [${dims.join(", ")}]`);

      return {
        data: outputTensor.data as Float32Array,
        width: outWidth,
        height: outHeight,
      };
    } finally {
      inputTensor?.dispose();
    }
  }

  /**
   * Convert CHW output tensor back to a canvas image.
   */
  private postprocess(
    data: Float32Array,
    width: number,
    height: number,
  ): CoreCanvas {
    const canvas = this.platform.createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const imageData = ctx.createImageData(width, height);
    const pixels = imageData.data;

    for (let h = 0; h < height; h++) {
      for (let w = 0; w < width; w++) {
        const pixelIdx = (h * width + w) * 4;
        const tensorBaseIdx = h * width + w;

        for (let c = 0; c < NUM_CHANNELS; c++) {
          const value = data[c * height * width + tensorBaseIdx]!;
          pixels[pixelIdx + c] = Math.round(
            Math.min(1.0, Math.max(0.0, value)) * 255,
          );
        }
        pixels[pixelIdx + 3] = 255; // Alpha
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }
}
