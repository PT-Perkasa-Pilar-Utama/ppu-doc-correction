import type { InferenceSession } from "onnxruntime-common";
import { CanvasProcessor } from "ppu-ocv/canvas";
import {
  DEFAULT_DEBUGGING_OPTIONS,
  DEFAULT_TEXT_ORIENT_OPTIONS,
} from "../constants.js";
import type {
  DebuggingOptions,
  TextOrientation,
  TextOrientOptions,
  TextOrientResult,
} from "../interface.js";
import type { CoreCanvas, PlatformProvider } from "./platform.js";

/** Input dimensions expected by the text orientation model. */
const INPUT_WIDTH = 160;
const INPUT_HEIGHT = 80;
const NUM_CHANNELS = 3;

/** Orientation classes matching model output indices. */
const ORIENTATIONS: TextOrientation[] = [0, 180];

/**
 * Platform-agnostic service for classifying text line orientation.
 *
 * Determines whether a text line image is upright (0 degrees) or
 * upside-down (180 degrees) and produces a corrected image.
 */
export class BaseTextOrientService {
  protected readonly options: TextOrientOptions;
  protected readonly debugging: DebuggingOptions;
  protected readonly session: InferenceSession;
  protected readonly platform: PlatformProvider;

  constructor(
    platform: PlatformProvider,
    session: InferenceSession,
    options: Partial<TextOrientOptions> = {},
    debugging: Partial<DebuggingOptions> = {},
  ) {
    this.platform = platform;
    this.session = session;
    this.options = { ...DEFAULT_TEXT_ORIENT_OPTIONS, ...options };
    this.debugging = { ...DEFAULT_DEBUGGING_OPTIONS, ...debugging };
  }

  protected log(message: string): void {
    if (this.debugging.verbose) {
      console.log(`[TextOrientService] ${message}`);
    }
  }

  /**
   * Classify the orientation of a text line image and return the corrected result.
   * @param image - Source image as ArrayBuffer or platform-specific Canvas.
   */
  async run(image: ArrayBuffer | CoreCanvas): Promise<TextOrientResult> {
    this.log("Starting text line orientation classification");

    const canvas = this.platform.isCanvas(image)
      ? image
      : await CanvasProcessor.prepareCanvas(image);

    const tensor = this.preprocess(canvas);
    const scores = await this.runInference(tensor);
    const orientation = this.getOrientation(scores);

    this.log(`Detected text orientation: ${orientation} degrees`);

    const correctedCanvas = this.applyRotation(canvas, orientation);
    const correctedImage = await CanvasProcessor.prepareBuffer(correctedCanvas);

    if (this.debugging.debug && this.debugging.debugFolder) {
      await this.platform.saveDebugImage(
        correctedCanvas,
        "text-orient-corrected",
        this.debugging.debugFolder,
      );
      this.log(
        `Debug image saved to: ${this.debugging.debugFolder}/text-orient-corrected`,
      );
    }

    return {
      orientation,
      scores,
      correctedImage,
    };
  }

  /**
   * Preprocess the image into a normalized CHW float tensor.
   *
   * For landscape images (width >= height): scales height to INPUT_HEIGHT,
   * preserves aspect ratio, and zero-pads the remaining width.
   *
   * For portrait images (height > width): scales width to INPUT_WIDTH,
   * preserves aspect ratio, and center-crops the height to INPUT_HEIGHT.
   * This avoids squishing a tall image into a tiny strip.
   */
  private preprocess(canvas: CoreCanvas): Float32Array {
    const { width: srcW, height: srcH } = canvas;

    let resizedW: number;
    let resizedH: number;
    let cropOffsetY = 0;

    if (srcW >= srcH) {
      // Landscape/square: scale to target height, pad width
      const ratio = srcW / srcH;
      resizedW = Math.min(Math.ceil(INPUT_HEIGHT * ratio), INPUT_WIDTH);
      resizedH = INPUT_HEIGHT;
    } else {
      // Portrait: scale to target width, center-crop height
      const ratio = srcH / srcW;
      resizedW = INPUT_WIDTH;
      resizedH = Math.ceil(INPUT_WIDTH * ratio);
      cropOffsetY = Math.max(0, Math.floor((resizedH - INPUT_HEIGHT) / 2));
    }

    const resized = new CanvasProcessor(canvas)
      .resize({ width: resizedW, height: resizedH })
      .toCanvas() as CoreCanvas;

    const ctx = resized.getContext("2d");
    const readH = Math.min(resizedH - cropOffsetY, INPUT_HEIGHT);
    const imageData = ctx.getImageData(0, cropOffsetY, resizedW, readH);
    const rgbaData = imageData.data;

    // Initialize tensor with zeros (padding already zero-filled)
    const tensor = new Float32Array(NUM_CHANNELS * INPUT_HEIGHT * INPUT_WIDTH);
    const { mean, stdDeviation } = this.options;
    const fillW = Math.min(resizedW, INPUT_WIDTH);

    for (let h = 0; h < readH; h++) {
      for (let w = 0; w < fillW; w++) {
        const rgbaIdx = (h * resizedW + w) * 4;
        const tensorBaseIdx = h * INPUT_WIDTH + w;

        for (let c = 0; c < NUM_CHANNELS; c++) {
          const pixelValue = rgbaData[rgbaIdx + c]! / 255.0;
          const normalizedValue = (pixelValue - mean![c]!) / stdDeviation![c]!;
          tensor[c * INPUT_HEIGHT * INPUT_WIDTH + tensorBaseIdx] =
            normalizedValue;
        }
      }
    }

    this.log(
      `Preprocessed: ${srcW}x${srcH} -> ${resizedW}x${resizedH}` +
        (cropOffsetY > 0
          ? ` (center-cropped to ${INPUT_WIDTH}x${INPUT_HEIGHT})`
          : ` (padded to ${INPUT_WIDTH}x${INPUT_HEIGHT})`),
    );
    return tensor;
  }

  /**
   * Run ONNX inference and return softmax scores.
   */
  private async runInference(tensor: Float32Array): Promise<[number, number]> {
    let inputTensor: InstanceType<typeof this.platform.ort.Tensor> | undefined;

    try {
      this.log("Running inference...");

      inputTensor = new this.platform.ort.Tensor("float32", tensor, [
        1,
        NUM_CHANNELS,
        INPUT_HEIGHT,
        INPUT_WIDTH,
      ]);

      const feeds = { x: inputTensor };
      const results = await this.session.run(feeds);
      const outputName = this.session.outputNames[0] || "fetch_name_0";
      const outputTensor = results[outputName];

      if (!outputTensor) {
        throw new Error(`Output tensor '${outputName}' not found in results`);
      }

      const rawScores = outputTensor.data as Float32Array;
      const scores = this.softmax(rawScores);

      this.log(`Scores: [${scores.map((s) => s.toFixed(4)).join(", ")}]`);

      return scores as [number, number];
    } finally {
      inputTensor?.dispose();
    }
  }

  /**
   * Compute softmax over raw logits.
   */
  private softmax(logits: Float32Array): number[] {
    const maxLogit = Math.max(...logits);
    const exps = Array.from(logits, (v) => Math.exp(v - maxLogit));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sumExp);
  }

  /**
   * Determine orientation from softmax scores.
   */
  private getOrientation(scores: [number, number]): TextOrientation {
    return scores[0]! >= scores[1]! ? ORIENTATIONS[0]! : ORIENTATIONS[1]!;
  }

  /**
   * Rotate the canvas 180 degrees if needed.
   */
  private applyRotation(
    canvas: CoreCanvas,
    orientation: TextOrientation,
  ): CoreCanvas {
    if (orientation === 0) {
      return canvas;
    }

    const { width, height } = canvas;
    const rotated = this.platform.createCanvas(width, height);
    const ctx = rotated.getContext("2d");

    ctx.translate(width / 2, height / 2);
    ctx.rotate(Math.PI);
    ctx.drawImage(canvas, -width / 2, -height / 2);

    return rotated;
  }
}
