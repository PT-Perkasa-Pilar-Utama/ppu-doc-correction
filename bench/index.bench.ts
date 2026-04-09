import { bench, group, run } from "mitata";
import { DocOrientService } from "../src/processor/doc-orient.service.js";
import { TextUnwarpService } from "../src/processor/text-unwarp.service.js";
import { TextOrientService } from "../src/processor/text-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const rotatedDocBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-doc-1.png",
).arrayBuffer();
const unwarpBuffer = await Bun.file(
  import.meta.dir + "/../assets/unwarp-1.jpg",
).arrayBuffer();
const rotatedTextBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-text-1.png",
).arrayBuffer();

const docOrientService = new DocOrientService({
  model: `${MODELS_DIR}/PP-LCNet_x1_0_doc_ori.onnx`,
});
const textUnwarpService = new TextUnwarpService({
  model: `${MODELS_DIR}/UVDoc.onnx`,
});
const textOrientService = new TextOrientService({
  model: `${MODELS_DIR}/PP-LCNet_x0_25_textline_ori.onnx`,
});

// warm up lazy loading
await docOrientService.run(rotatedDocBuffer);
await textUnwarpService.run(unwarpBuffer);
await textOrientService.run(rotatedTextBuffer);

group("Document Correction", () => {
  bench("DocOrientService.run()", async () => {
    await docOrientService.run(rotatedDocBuffer);
  });

  bench("TextUnwarpService.run()", async () => {
    await textUnwarpService.run(unwarpBuffer);
  });

  bench("TextOrientService.run()", async () => {
    await textOrientService.run(rotatedTextBuffer);
  });
});

await run();

await docOrientService.destroy();
await textUnwarpService.destroy();
await textOrientService.destroy();
