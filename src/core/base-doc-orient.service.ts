import type { InferenceSession } from "onnxruntime-common";
import { CanvasProcessor } from "ppu-ocv/canvas";
import {
  DEFAULT_DEBUGGING_OPTIONS,
  DEFAULT_DOC_ORIENT_OPTIONS,
} from "../constants.js";
import type {
  DebuggingOptions,
  DocOrientation,
  DocOrientOptions,
  DocOrientResult,
} from "../interface.js";
import type { CoreCanvas, PlatformProvider } from "./platform.js";

/** Input dimensions expected by the doc orientation model. */
const INPUT_WIDTH = 224;
const INPUT_HEIGHT = 224;
const NUM_CHANNELS = 3;

/** Orientation classes in degree order matching model output indices. */
const ORIENTATIONS: DocOrientation[] = [0, 90, 180, 270];

/**
 * Platform-agnostic service for classifying document image orientation.
 *
 * Determines whether a document image is rotated 0, 90, 180, or 270 degrees
 * and produces a corrected image.
 */
export class BaseDocOrientService {
  protected readonly options: DocOrientOptions;
  protected readonly debugging: DebuggingOptions;
  protected readonly session: InferenceSession;
  protected readonly platform: PlatformProvider;

  constructor(
    platform: PlatformProvider,
    session: InferenceSession,
    options: Partial<DocOrientOptions> = {},
    debugging: Partial<DebuggingOptions> = {},
  ) {
    this.platform = platform;
    this.session = session;
    this.options = { ...DEFAULT_DOC_ORIENT_OPTIONS, ...options };
    this.debugging = { ...DEFAULT_DEBUGGING_OPTIONS, ...debugging };
  }

  protected log(message: string): void {
    if (this.debugging.verbose) {
      console.log(`[DocOrientService] ${message}`);
    }
  }

  /**
   * Classify the orientation of a document image and return the corrected result.
   * @param image - Source image as ArrayBuffer or platform-specific Canvas.
   */
  async run(image: ArrayBuffer | CoreCanvas): Promise<DocOrientResult> {
    this.log("Starting document orientation classification");

    const canvas = this.platform.isCanvas(image)
      ? image
      : await CanvasProcessor.prepareCanvas(image);

    const tensor = this.preprocess(canvas);
    const scores = await this.runInference(tensor);
    const orientation = this.getOrientation(scores);

    this.log(`Detected orientation: ${orientation} degrees`);

    const correctedCanvas = this.applyRotation(canvas, orientation);
    const correctedImage = await CanvasProcessor.prepareBuffer(correctedCanvas);

    if (this.debugging.debug && this.debugging.debugFolder) {
      await this.platform.saveDebugImage(
        correctedCanvas,
        "doc-orient-corrected",
        this.debugging.debugFolder,
      );
      this.log(
        `Debug image saved to: ${this.debugging.debugFolder}/doc-orient-corrected`,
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
   * Uses letterbox resize: scales the image so the longer side fits 224px,
   * preserves aspect ratio, and centers on a zero-padded 224x224 canvas.
   */
  private preprocess(canvas: CoreCanvas): Float32Array {
    const { width: srcW, height: srcH } = canvas;
    const scale = Math.min(INPUT_WIDTH / srcW, INPUT_HEIGHT / srcH);

    const resizedW = Math.round(srcW * scale);
    const resizedH = Math.round(srcH * scale);
    const offsetX = Math.floor((INPUT_WIDTH - resizedW) / 2);
    const offsetY = Math.floor((INPUT_HEIGHT - resizedH) / 2);

    const resized = new CanvasProcessor(canvas)
      .resize({ width: resizedW, height: resizedH })
      .toCanvas() as CoreCanvas;

    const resizedCtx = resized.getContext("2d");
    const imageData = resizedCtx.getImageData(0, 0, resizedW, resizedH);
    const rgbaData = imageData.data;

    // Initialize tensor with zeros (padding)
    const tensor = new Float32Array(NUM_CHANNELS * INPUT_HEIGHT * INPUT_WIDTH);
    const { mean, stdDeviation } = this.options;

    for (let h = 0; h < resizedH; h++) {
      for (let w = 0; w < resizedW; w++) {
        const rgbaIdx = (h * resizedW + w) * 4;
        const tensorBaseIdx = (h + offsetY) * INPUT_WIDTH + (w + offsetX);

        for (let c = 0; c < NUM_CHANNELS; c++) {
          const pixelValue = rgbaData[rgbaIdx + c]! / 255.0;
          const normalizedValue = (pixelValue - mean![c]!) / stdDeviation![c]!;
          tensor[c * INPUT_HEIGHT * INPUT_WIDTH + tensorBaseIdx] =
            normalizedValue;
        }
      }
    }

    this.log(
      `Preprocessed: ${srcW}x${srcH} -> ${resizedW}x${resizedH} (centered on ${INPUT_WIDTH}x${INPUT_HEIGHT})`,
    );
    return tensor;
  }

  /**
   * Run ONNX inference and return softmax scores.
   */
  private async runInference(
    tensor: Float32Array,
  ): Promise<[number, number, number, number]> {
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

      return scores as [number, number, number, number];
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
  private getOrientation(
    scores: [number, number, number, number],
  ): DocOrientation {
    let maxIdx = 0;
    let maxScore = scores[0];
    for (let i = 1; i < scores.length; i++) {
      if (scores[i]! > maxScore) {
        maxScore = scores[i]!;
        maxIdx = i;
      }
    }
    return ORIENTATIONS[maxIdx]!;
  }

  /**
   * Rotate the canvas to correct orientation.
   */
  private applyRotation(
    canvas: CoreCanvas,
    orientation: DocOrientation,
  ): CoreCanvas {
    if (orientation === 0) {
      return canvas;
    }

    const { width, height } = canvas;
    const swapDimensions = orientation === 90 || orientation === 270;
    const outWidth = swapDimensions ? height : width;
    const outHeight = swapDimensions ? width : height;

    const rotated = this.platform.createCanvas(outWidth, outHeight);
    const ctx = rotated.getContext("2d");

    ctx.translate(outWidth / 2, outHeight / 2);
    // Rotate in the opposite direction to correct the orientation
    ctx.rotate((-orientation * Math.PI) / 180);
    ctx.drawImage(canvas, -width / 2, -height / 2);

    return rotated;
  }
}
