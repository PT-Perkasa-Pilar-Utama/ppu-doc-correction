import { Glob } from "bun";
import { exec } from "./utils";

const DIR = import.meta.dir + "/../tests";

const exactTest = process.argv[2];

Bun.$.cwd(DIR);

if (exactTest != null) {
  const path = `${exactTest}.test.ts`;
  console.log("Running test:", path);
  await exec`bun test ${path}`;
} else
  for (const path of new Glob("**/*.test.ts").scanSync(DIR)) {
    console.log("Running test:", path);
    await exec`bun test ${path}`;
  }