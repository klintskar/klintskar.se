import fs from "node:fs";
import path from "node:path";
import { dataDirectory } from "./database";

export const uploadsDirectory = path.join(dataDirectory, "uploads");
export const recycleBinDirectory = path.join(dataDirectory, "recycle-bin");
export const cosyCraftsImagesDirectory = path.join(dataDirectory, "cosycrafts");

fs.mkdirSync(uploadsDirectory, { recursive: true });
fs.mkdirSync(recycleBinDirectory, { recursive: true });
fs.mkdirSync(cosyCraftsImagesDirectory, { recursive: true });

export function userUploadsDirectory(userId: string) {
  const directory = path.join(uploadsDirectory, userId);
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

export function userRecycleBinDirectory(userId: string) {
  const directory = path.join(recycleBinDirectory, userId);
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}
