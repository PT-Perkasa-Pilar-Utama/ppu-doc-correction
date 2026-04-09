import { describe, expect, test } from "bun:test";
import { DocOrientService } from "../src/processor/doc-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";
const MODEL_PATH = `${MODELS_DIR}/PP-LCNet_x1_0_doc_ori.onnx`;

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-doc-1.png",
).arrayBuffer();

describe("DocOrientService", () => {
  test("should lazily load model and classify orientation", async () => {
    const service = new DocOrientService({ model: MODEL_PATH });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(imageBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.orientation).toBeOneOf([0, 90, 180, 270]);
    expect(result.scores).toBeArray();
    expect(result.scores.length).toBe(4);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(MODEL_PATH).arrayBuffer();
    const service = new DocOrientService({ model: modelBuf });

    const result = await service.run(imageBuffer);
    expect(result.orientation).toBeOneOf([0, 90, 180, 270]);
  });

  test("should produce consistent results", async () => {
    const service = new DocOrientService({ model: MODEL_PATH });

    const r1 = await service.run(imageBuffer);
    const r2 = await service.run(imageBuffer);

    expect(r1.orientation).toBe(r2.orientation);
    for (let i = 0; i < 4; i++) {
      expect(r1.scores[i]).toBe(r2.scores[i]);
    }
  });

  test("should support debug mode", async () => {
    const service = new DocOrientService({
      model: MODEL_PATH,
      debugging: { debug: true, verbose: true, debugFolder: "out" },
    });

    const result = await service.run(imageBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should release resources on destroy", async () => {
    const service = new DocOrientService({ model: MODEL_PATH });
    expect(service.isInitialized()).toBe(false);
    await service.run(imageBuffer);
    expect(service.isInitialized()).toBe(true);

    await service.destroy();
    expect(service.isInitialized()).toBe(false);
  });
});
