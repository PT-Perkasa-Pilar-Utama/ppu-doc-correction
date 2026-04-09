import { TextOrientService } from "../src";
// import { TextOrientService } from "ppu-doc-correction";

const service = new TextOrientService({
  debugging: {
    debug: true,
    verbose: true,
  },
});

const IMAGES = [
  "/../assets/rotated-text-1.png",
  "/../assets/rotated-text-2.png"
]

for (const imagePath of IMAGES) {
  const fileBuffer = await Bun.file(import.meta.dir + imagePath).arrayBuffer();

  const startTime = Date.now();
  const result = await service.run(fileBuffer);
  const speed = Date.now() - startTime;

  console.log(`Detected text orientation: ${result.orientation} degrees`);
  console.log(`Scores: ${JSON.stringify(result.scores)}`);
  console.log(`Output size: ${result.correctedImage.byteLength} bytes`);
  console.log(`Operation completed in ${speed} ms`);

  await service.destroy();
}