import { bench, run, summary } from "mitata";
import { TextOrientService } from "../src/processor/text-orient.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const service = new TextOrientService({
  model: `${MODELS_DIR}/PP-LCNet_x0_25_textline_ori.onnx`,
});

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/rotated-text-1.png",
).arrayBuffer();

await service.run(imageBuffer);

summary(() => {
  bench("TextOrientService.run()", async () => {
    await service.run(imageBuffer);
  });
});

run().then(() => {
  service.destroy();
});
