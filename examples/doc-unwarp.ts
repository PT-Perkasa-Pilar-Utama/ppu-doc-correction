import { TextUnwarpService } from "../src";
// import { TextUnwarpService } from "ppu-doc-correction";

const service = new TextUnwarpService({
  debugging: {
    debug: true,
    verbose: true,
  },
});

const IMAGES = [
  "/../assets/unwarp-1.jpg",
  "/../assets/unwarp-2.jpg"
];

for (const imagePath of IMAGES) {
  const fileBuffer = await Bun.file(import.meta.dir + imagePath).arrayBuffer();

  const startTime = Date.now();
  const result = await service.run(fileBuffer);
  const speed = Date.now() - startTime;

  console.log(`Output size: ${result.correctedImage.byteLength} bytes`);
  console.log(`Operation completed in ${speed} ms`);

await service.destroy();
}