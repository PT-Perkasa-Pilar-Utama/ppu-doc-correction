import { bench, run, summary } from "mitata";
import { DocOrientService } from "../src/processor/doc-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const service = new DocOrientService({
  model: `${MODELS_DIR}/PP-LCNet_x1_0_doc_ori.onnx`,
});

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-doc-1.jpg",
).arrayBuffer();

await service.run(imageBuffer);

summary(() => {
  bench("DocOrientService.run()", async () => {
    await service.run(imageBuffer);
  });
});

run().then(() => {
  service.destroy();
});
