import { bench, run, summary } from "mitata";
import { TextUnwarpService } from "../src/processor/text-unwarp.service.js";

const MODELS_DIR = import.meta.dir + "/../../ppu-paddle-ocr-models/correction";

const service = new TextUnwarpService({
  model: `${MODELS_DIR}/UVDoc.onnx`,
});

const imageBuffer = await Bun.file(
  import.meta.dir + "/../assets/unwarp-2.jpg",
).arrayBuffer();

await service.run(imageBuffer);

summary(() => {
  bench("TextUnwarpService.run()", async () => {
    await service.run(imageBuffer);
  });
});

run().then(() => {
  service.destroy();
});
