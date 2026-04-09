import { afterEach, describe, expect, test } from "bun:test";
import { DocOrientService } from "../src/processor/doc-orient.service.js";
import { TextUnwarpService } from "../src/processor/text-unwarp.service.js";
import { TextOrientService } from "../src/processor/text-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const docOrientModel = `${MODELS_DIR}/PP-LCNet_x1_0_doc_ori.onnx`;
const textUnwarpModel = `${MODELS_DIR}/UVDoc.onnx`;
const textOrientModel = `${MODELS_DIR}/PP-LCNet_x0_25_textline_ori.onnx`;

const rotatedDocBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-doc-1.png",
).arrayBuffer();

const rotatedTextBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-text-1.png",
).arrayBuffer();

const unwarpBuffer = await Bun.file(
  import.meta.dir + "/../assets/unwarp-1.jpg",
).arrayBuffer();

// ── DocOrientService ────────────────────────────────────────────────────

describe("DocOrientService", () => {
  let service: DocOrientService;

  afterEach(async () => {
    await service?.destroy();
  });

  test("should lazily load model and classify orientation", async () => {
    service = new DocOrientService({ model: docOrientModel });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(rotatedDocBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.orientation).toBeOneOf([0, 90, 180, 270]);
    expect(result.scores).toBeArray();
    expect(result.scores.length).toBe(4);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(docOrientModel).arrayBuffer();
    service = new DocOrientService({ model: modelBuf });

    const result = await service.run(rotatedDocBuffer);
    expect(result.orientation).toBeOneOf([0, 90, 180, 270]);
  });

  test("should produce consistent results", async () => {
    service = new DocOrientService({ model: docOrientModel });

    const r1 = await service.run(rotatedDocBuffer);
    const r2 = await service.run(rotatedDocBuffer);

    expect(r1.orientation).toBe(r2.orientation);
    for (let i = 0; i < 4; i++) {
      expect(r1.scores[i]).toBe(r2.scores[i]);
    }
  });

  test("should support debug mode", async () => {
    service = new DocOrientService({
      model: docOrientModel,
      debugging: { debug: true, verbose: true, debugFolder: "out" },
    });

    const result = await service.run(rotatedDocBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should release resources on destroy", async () => {
    service = new DocOrientService({ model: docOrientModel });
    await service.run(rotatedDocBuffer);
    expect(service.isInitialized()).toBe(true);

    await service.destroy();
    expect(service.isInitialized()).toBe(false);
  });
});

// ── TextUnwarpService ───────────────────────────────────────────────────

describe("TextUnwarpService", () => {
  let service: TextUnwarpService;

  afterEach(async () => {
    await service?.destroy();
  });

  test("should lazily load model and unwarp image", async () => {
    service = new TextUnwarpService({ model: textUnwarpModel });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(unwarpBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(textUnwarpModel).arrayBuffer();
    service = new TextUnwarpService({ model: modelBuf });

    const result = await service.run(unwarpBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });
});

// ── TextOrientService ───────────────────────────────────────────────────

describe("TextOrientService", () => {
  let service: TextOrientService;

  afterEach(async () => {
    await service?.destroy();
  });

  test("should lazily load model and classify text orientation", async () => {
    service = new TextOrientService({ model: textOrientModel });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(rotatedTextBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.orientation).toBeOneOf([0, 180]);
    expect(result.scores).toBeArray();
    expect(result.scores.length).toBe(2);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(textOrientModel).arrayBuffer();
    service = new TextOrientService({ model: modelBuf });

    const result = await service.run(rotatedTextBuffer);
    expect(result.orientation).toBeOneOf([0, 180]);
  });

  test("should release resources on destroy", async () => {
    service = new TextOrientService({ model: textOrientModel });
    await service.run(rotatedTextBuffer);
    expect(service.isInitialized()).toBe(true);

    await service.destroy();
    expect(service.isInitialized()).toBe(false);
  });
});
