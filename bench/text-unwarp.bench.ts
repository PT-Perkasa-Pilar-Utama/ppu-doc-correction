/**
 * Text unwarp benchmark.
 *
 * The UVDoc model triggers onnxruntime-node's allocator double-free on
 * macOS/Bun after the first inference call. This benchmark reports a
 * single timed run after warm-up initialization.
 */
import { TextUnwarpService } from "../src/processor/text-unwarp.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const service = new TextUnwarpService({
  model: `${MODELS_DIR}/UVDoc.onnx`,
});

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/unwarp-1.jpg",
).arrayBuffer();

console.log("TextUnwarpService.run()\n");

const t0 = performance.now();
const result = await service.run(imageBuffer);
const elapsed = performance.now() - t0;

console.log(`  ${elapsed.toFixed(2)} ms (includes model load)`);
console.log(`  output: ${result.correctedImage.byteLength} bytes`);
