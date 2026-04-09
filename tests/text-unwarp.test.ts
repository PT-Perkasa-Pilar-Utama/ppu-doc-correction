import { describe, expect, test } from "bun:test";
import { TextUnwarpService } from "../src/processor/text-unwarp.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";
const MODEL_PATH = `${MODELS_DIR}/UVDoc.onnx`;

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/unwarp-1.jpg",
).arrayBuffer();

describe("TextUnwarpService", () => {
  test("should lazily load model and unwarp image", async () => {
    const service = new TextUnwarpService({ model: MODEL_PATH });

    expect(service.isInitialized()).toBe(false);

    const result = await service.run(imageBuffer);

    expect(service.isInitialized()).toBe(true);
    expect(result.correctedImage).toBeInstanceOf(ArrayBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should accept ArrayBuffer model input", async () => {
    const modelBuf = await Bun.file(MODEL_PATH).arrayBuffer();
    const service = new TextUnwarpService({ model: modelBuf });

    const result = await service.run(imageBuffer);
    expect(result.correctedImage.byteLength).toBeGreaterThan(0);
  });

  test("should release resources on destroy", async () => {
    const service = new TextUnwarpService({ model: MODEL_PATH });
    expect(service.isInitialized()).toBe(false);
    await service.run(imageBuffer);
    expect(service.isInitialized()).toBe(true);

    await service.destroy();
    expect(service.isInitialized()).toBe(false);
  });
});
