import type {
  DebuggingOptions,
  DocOrientOptions,
  SessionOptions,
  TextOrientOptions,
  TextUnwarpOptions,
} from "./interface.js";

/** Base URL for downloading default correction model files from GitHub. */
export const MODEL_BASE_URL =
  "https://media.githubusercontent.com/media/PT-Perkasa-Pilar-Utama/ppu-paddle-ocr-models/main";

/** Default model file URLs for each correction model. */
export const MODEL_URLS: Record<string, string> = {
  docOrient: `${MODEL_BASE_URL}/correction/PP-LCNet_x1_0_doc_ori.onnx`,
  textUnwarp: `${MODEL_BASE_URL}/correction/UVDoc.onnx`,
  textOrient: `${MODEL_BASE_URL}/correction/PP-LCNet_x0_25_textline_ori.onnx`,
};

/** Default debugging options -- logging and image dumps disabled. */
export const DEFAULT_DEBUGGING_OPTIONS: DebuggingOptions = {
  verbose: false,
  debug: false,
  debugFolder: "out",
};

/** Default ONNX Runtime session options. */
export const DEFAULT_SESSION_OPTIONS: SessionOptions = {
  executionProviders: ["cpu"],
  graphOptimizationLevel: "all",
  enableCpuMemArena: true,
  enableMemPattern: true,
  executionMode: "sequential",
  interOpNumThreads: 0,
  intraOpNumThreads: 0,
};

/** Default document orientation classification options. */
export const DEFAULT_DOC_ORIENT_OPTIONS: DocOrientOptions = {
  mean: [0.485, 0.456, 0.406],
  stdDeviation: [0.229, 0.224, 0.225],
};

/** Default text image unwarping options. */
export const DEFAULT_TEXT_UNWARP_OPTIONS: TextUnwarpOptions = {
  preserveDimensions: true,
};

/** Default text line orientation classification options. */
export const DEFAULT_TEXT_ORIENT_OPTIONS: TextOrientOptions = {
  mean: [0.485, 0.456, 0.406],
  stdDeviation: [0.229, 0.224, 0.225],
};
