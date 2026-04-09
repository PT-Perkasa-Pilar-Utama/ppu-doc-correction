/**
 * ONNX Runtime session configuration options.
 */
export interface SessionOptions {
  /**
   * Execution providers to use for inference (e.g., 'cpu', 'cuda').
   * @default ['cpu']
   */
  executionProviders?: string[];

  /**
   * Graph optimization level for ONNX Runtime.
   * @default 'all'
   */
  graphOptimizationLevel?: "disabled" | "basic" | "extended" | "layout" | "all";

  /**
   * Enable CPU memory arena for better memory management.
   * @default true
   */
  enableCpuMemArena?: boolean;

  /**
   * Enable memory pattern optimization.
   * @default true
   */
  enableMemPattern?: boolean;

  /**
   * Execution mode for the session.
   * @default 'sequential'
   */
  executionMode?: "sequential" | "parallel";

  /**
   * Number of inter-op threads. 0 lets ONNX decide.
   * @default 0
   */
  interOpNumThreads?: number;

  /**
   * Number of intra-op threads. 0 lets ONNX decide.
   * @default 0
   */
  intraOpNumThreads?: number;
}

/**
 * Controls verbose output and image dumps for debugging.
 */
export interface DebuggingOptions {
  /**
   * Enable detailed logging of each processing step.
   * @default false
   */
  verbose?: boolean;

  /**
   * Save intermediate image data to disk for inspection.
   * @default false
   */
  debug?: boolean;

  /**
   * Directory where debug images will be written.
   * Relative to the current working directory.
   * @default "out"
   */
  debugFolder?: string;
}

/**
 * Document image orientation (0, 90, 180, or 270 degrees).
 */
export type DocOrientation = 0 | 90 | 180 | 270;

/**
 * Text line orientation (0 or 180 degrees).
 */
export type TextOrientation = 0 | 180;

/**
 * Preprocessing options for document orientation classification.
 */
export interface DocOrientOptions {
  /**
   * Per-channel mean values for input normalization [R, G, B].
   * @default [0.485, 0.456, 0.406]
   */
  mean?: [number, number, number];

  /**
   * Per-channel standard deviation values for input normalization [R, G, B].
   * @default [0.229, 0.224, 0.225]
   */
  stdDeviation?: [number, number, number];
}

/**
 * Preprocessing options for text image unwarping.
 */
export interface TextUnwarpOptions {
  /**
   * Whether to preserve the original image dimensions in the output.
   * When true, the output is resized to match the input dimensions.
   * @default true
   */
  preserveDimensions?: boolean;
}

/**
 * Preprocessing options for text line orientation classification.
 */
export interface TextOrientOptions {
  /**
   * Per-channel mean values for input normalization [R, G, B].
   * @default [0.485, 0.456, 0.406]
   */
  mean?: [number, number, number];

  /**
   * Per-channel standard deviation values for input normalization [R, G, B].
   * @default [0.229, 0.224, 0.225]
   */
  stdDeviation?: [number, number, number];
}

/**
 * Result of document orientation classification.
 */
export interface DocOrientResult {
  /** Detected orientation angle in degrees. */
  orientation: DocOrientation;
  /** Confidence scores for each orientation class [0, 90, 180, 270]. */
  scores: [number, number, number, number];
  /** Corrected image as an ArrayBuffer (PNG encoded). */
  correctedImage: ArrayBuffer;
}

/**
 * Result of text image unwarping.
 */
export interface TextUnwarpResult {
  /** Unwarped image as an ArrayBuffer (PNG encoded). */
  correctedImage: ArrayBuffer;
}

/**
 * Result of text line orientation classification.
 */
export interface TextOrientResult {
  /** Detected orientation angle in degrees. */
  orientation: TextOrientation;
  /** Confidence scores for each orientation class [0, 180]. */
  scores: [number, number];
  /** Corrected image as an ArrayBuffer (PNG encoded). */
  correctedImage: ArrayBuffer;
}

/**
 * Options for the DocOrientService.
 */
export interface DocOrientServiceOptions {
  /** ONNX model source: file path, URL, or ArrayBuffer. Omit for default. */
  model?: string | ArrayBuffer;
  /** Preprocessing options. */
  docOrient?: DocOrientOptions;
  /** Debugging options. */
  debugging?: DebuggingOptions;
  /** ONNX Runtime session options. */
  session?: SessionOptions;
}

/**
 * Options for the TextUnwarpService.
 */
export interface TextUnwarpServiceOptions {
  /** ONNX model source: file path, URL, or ArrayBuffer. Omit for default. */
  model?: string | ArrayBuffer;
  /** Preprocessing options. */
  textUnwarp?: TextUnwarpOptions;
  /** Debugging options. */
  debugging?: DebuggingOptions;
  /** ONNX Runtime session options. */
  session?: SessionOptions;
}

/**
 * Options for the TextOrientService.
 */
export interface TextOrientServiceOptions {
  /** ONNX model source: file path, URL, or ArrayBuffer. Omit for default. */
  model?: string | ArrayBuffer;
  /** Preprocessing options. */
  textOrient?: TextOrientOptions;
  /** Debugging options. */
  debugging?: DebuggingOptions;
  /** ONNX Runtime session options. */
  session?: SessionOptions;
}
