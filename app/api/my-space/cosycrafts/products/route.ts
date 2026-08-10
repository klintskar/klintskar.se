import { randomUUID } from "node:crypto";
import path from "node:path";
import { unlink, writeFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { requireMySpaceUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import { accessErrorResponse } from "@/lib/api-errors";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { writeAuditEvent } from "@/lib/audit-log";
import {
  COSYCRAFTS_IMAGE_TYPES,
  COSYCRAFTS_MAX_IMAGE_SIZE,
  CosyCraftsValidationError,
  hasValidImageSignature,
  listCosyCraftsProducts,
  parseProductFields,
  requireCosyCraftsAccess,
} from "@/lib/cosycrafts";
import { cosyCraftsImagesDirectory } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireMySpaceUser();
    requireCosyCraftsAccess(user);
    return NextResponse.json({ products: listCosyCraftsProducts() });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to load products." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!isTrustedMySpaceRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  let imagePath: string | undefined;
  try {
    const user = await requireMySpaceUser();
    requireCosyCraftsAccess(user);
    const formData = await request.formData();
    const fields = parseProductFields(formData);
    const image = formData.get("image");
    if (!(image instanceof File) || image.size < 1) {
      return NextResponse.json({ error: "Choose a product image." }, { status: 400 });
    }
    if (image.size > COSYCRAFTS_MAX_IMAGE_SIZE || !COSYCRAFTS_IMAGE_TYPES.has(image.type)) {
      return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image up to 10 MiB." }, { status: 400 });
    }
    const imageBuffer = Buffer.from(await image.arrayBuffer());
    if (!hasValidImageSignature(imageBuffer, image.type)) {
      return NextResponse.json({ error: "The uploaded image does not match its file type." }, { status: 400 });
    }
    const productId = randomUUID();
    const storedName = randomUUID();
    imagePath = path.join(cosyCraftsImagesDirectory, storedName);
    await writeFile(imagePath, imageBuffer, { flag: "wx" });
    const now = Date.now();
    database.prepare(
      `INSERT INTO cosycrafts_products (
        id, name_sv, name_en, description_sv, description_en, size,
        price_ore, stock, image_stored_name, image_mime_type, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(productId, fields.nameSv, fields.nameEn, fields.descriptionSv, fields.descriptionEn,
      fields.size, fields.priceOre, fields.stock, storedName, image.type, now, now);
    writeAuditEvent({ actorUserId: user.id, action: "cosycrafts.product.create", metadata: { productId } });
    return NextResponse.json({ success: true, productId }, { status: 201 });
  } catch (error) {
    if (imagePath) await unlink(imagePath).catch(() => undefined);
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof CosyCraftsValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Unable to create CosyCrafts product:", error);
    return NextResponse.json({ error: "Unable to create the product." }, { status: 500 });
  }
}
