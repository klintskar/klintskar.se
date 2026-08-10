import "server-only";
import { database } from "./database";
import { AccessError } from "./current-user";

export const COSYCRAFTS_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
export const COSYCRAFTS_MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const COSYCRAFTS_SIZES = ["small", "medium", "large"] as const;

export type CosyCraftsSize = (typeof COSYCRAFTS_SIZES)[number];

export class CosyCraftsValidationError extends Error {}

export type CosyCraftsProduct = {
  id: string;
  name_sv: string;
  name_en: string;
  description_sv: string;
  description_en: string;
  size: CosyCraftsSize;
  price_ore: number;
  stock: number;
  image_stored_name: string;
  image_mime_type: string;
  created_at: number;
  updated_at: number;
};

export function hasValidImageSignature(buffer: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8;
  if (mimeType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === "image/gif") return ["GIF87a", "GIF89a"].includes(buffer.subarray(0, 6).toString("ascii"));
  if (mimeType === "image/webp") return buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

export function canManageCosyCrafts(user: { id: string; role?: string | null }) {
  if (user.role === "admin") return true;
  return Boolean(
    database.prepare("SELECT 1 FROM cosycrafts_access WHERE user_id = ?").get(user.id),
  );
}

export function requireCosyCraftsAccess(user: { id: string; role?: string | null }) {
  if (!canManageCosyCrafts(user)) throw new AccessError("forbidden");
}

export function listCosyCraftsProducts() {
  return database.prepare(
    `SELECT * FROM cosycrafts_products
     ORDER BY name_sv COLLATE NOCASE, created_at`,
  ).all() as CosyCraftsProduct[];
}

export function parseProductFields(formData: FormData) {
  const text = (name: string, max: number) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim().slice(0, max + 1) : "";
  };
  const nameSv = text("nameSv", 120);
  const nameEn = text("nameEn", 120);
  const descriptionSv = text("descriptionSv", 2_000);
  const descriptionEn = text("descriptionEn", 2_000);
  const size = text("size", 10);
  const price = Number(text("price", 20).replace(",", "."));
  const stock = Number(text("stock", 12));

  if (!nameSv || nameSv.length > 120 || !nameEn || nameEn.length > 120) {
    throw new CosyCraftsValidationError("Product names must be between 1 and 120 characters.");
  }
  if (!descriptionSv || descriptionSv.length > 2_000 || !descriptionEn || descriptionEn.length > 2_000) {
    throw new CosyCraftsValidationError("Product descriptions must be between 1 and 2,000 characters.");
  }
  if (!COSYCRAFTS_SIZES.includes(size as CosyCraftsSize)) {
    throw new CosyCraftsValidationError("Choose a valid product size.");
  }
  if (!Number.isFinite(price) || price < 0 || price > 1_000_000) {
    throw new CosyCraftsValidationError("Enter a valid price.");
  }
  if (!Number.isSafeInteger(stock) || stock < 0 || stock > 1_000_000) {
    throw new CosyCraftsValidationError("Enter a valid stock amount.");
  }

  return {
    nameSv,
    nameEn,
    descriptionSv,
    descriptionEn,
    size: size as CosyCraftsSize,
    priceOre: Math.round(price * 100),
    stock,
  };
}
