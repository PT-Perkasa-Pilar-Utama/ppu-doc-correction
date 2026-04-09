import { describe, expect, test } from "bun:test";
import { TextOrientService } from "../src/processor/text-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";
const MODEL_PATH = `${MODELS_DIR}/PP-LCNet_x0_25_textline_ori.onnx`;

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-text-1.png",
).arrayBuffer();

describe("TextOrientService", () => {
  test("should lazily load model and classify text orientation", async () => {
    const service = new TextOrientService({ model: MODEL_PATH });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(imageBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.orientation).toBeOneOf([0, 180]);
    expect(result.scores).toBeArray();
    expect(result.scores.length).toBe(2);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(MODEL_PATH).arrayBuffer();
    const service = new TextOrientService({ model: modelBuf });

    const result = await service.run(imageBuffer);
    expect(result.orientation).toBeOneOf([0, 180]);
  });

  test("should release resources on destroy", async () => {
    const service = new TextOrientService({ model: MODEL_PATH });
    expect(service.isInitialized()).toBe(false);
    await service.run(imageBuffer);
    expect(service.isInitialized()).toBe(true);

    await service.destroy();
    expect(service.isInitialized()).toBe(false);
  });
});
