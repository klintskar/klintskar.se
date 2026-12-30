import fs from "node:fs";
import path from "node:path";
import { dataDirectory } from "./database";

export const cosyCraftsImagesDirectory = path.join(dataDirectory, "cosycrafts");

fs.mkdirSync(cosyCraftsImagesDirectory, { recursive: true });
