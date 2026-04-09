/// <reference types='bun-types' />
import { DocOrientService } from "../src/processor/doc-orient.service.js";

// Clear the model cache (shared across all services)
const service = new DocOrientService();
service.clearModelCache();
