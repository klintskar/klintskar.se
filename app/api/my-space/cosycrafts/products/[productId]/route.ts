import path from "node:path";
import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { accessErrorResponse } from "@/lib/api-errors";
import { writeAuditEvent } from "@/lib/audit-log";
import {
  COSYCRAFTS_IMAGE_TYPES,
  COSYCRAFTS_MAX_IMAGE_SIZE,
  CosyCraftsValidationError,
  type CosyCraftsProduct,
  hasValidImageSignature,
  parseProductFields,
  requireCosyCraftsAccess,
} from "@/lib/cosycrafts";
import { requireMySpaceUser } from "@/lib/current-user";
import { database } from "@/lib/database";
import { isTrustedMySpaceRequest } from "@/lib/request-security";
import { cosyCraftsImagesDirectory } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ productId: string }> };

export async function PUT(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let newImagePath: string | undefined;
  try {
    const user = await requireMySpaceUser();
    requireCosyCraftsAccess(user);
    const { productId } = await params;
    const existing = database.prepare("SELECT * FROM cosycrafts_products WHERE id = ?").get(productId) as CosyCraftsProduct | undefined;
    if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    const formData = await request.formData();
    const fields = parseProductFields(formData);
    const image = formData.get("image");
    let storedName = existing.image_stored_name;
    let mimeType = existing.image_mime_type;
    if (image instanceof File && image.size > 0) {
      if (image.size > COSYCRAFTS_MAX_IMAGE_SIZE || !COSYCRAFTS_IMAGE_TYPES.has(image.type)) {
        return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image up to 10 MiB." }, { status: 400 });
      }
      const imageBuffer = Buffer.from(await image.arrayBuffer());
      if (!hasValidImageSignature(imageBuffer, image.type)) {
        return NextResponse.json({ error: "The uploaded image does not match its file type." }, { status: 400 });
      }
      storedName = randomUUID();
      mimeType = image.type;
      newImagePath = path.join(cosyCraftsImagesDirectory, storedName);
      await writeFile(newImagePath, imageBuffer, { flag: "wx" });
    }
    database.prepare(
      `UPDATE cosycrafts_products SET name_sv = ?, name_en = ?, description_sv = ?,
       description_en = ?, size = ?, price_ore = ?, stock = ?, image_stored_name = ?,
       image_mime_type = ?, updated_at = ? WHERE id = ?`,
    ).run(fields.nameSv, fields.nameEn, fields.descriptionSv, fields.descriptionEn,
      fields.size, fields.priceOre, fields.stock, storedName, mimeType, Date.now(), productId);
    if (newImagePath) {
      await unlink(path.join(cosyCraftsImagesDirectory, existing.image_stored_name)).catch(() => undefined);
    }
    writeAuditEvent({ actorUserId: user.id, action: "cosycrafts.product.update", metadata: { productId, imageReplaced: Boolean(newImagePath) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (newImagePath) await unlink(newImagePath).catch(() => undefined);
    const accessResponse = accessErrorResponse(error);
    if (accessResponse) return accessResponse;
    if (error instanceof CosyCraftsValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Unable to update CosyCrafts product:", error);
    return NextResponse.json({ error: "Unable to update the product." }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!isTrustedMySpaceRequest(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const user = await requireMySpaceUser();
    requireCosyCraftsAccess(user);
    const { productId } = await params;
    const existing = database.prepare("SELECT * FROM cosycrafts_products WHERE id = ?").get(productId) as CosyCraftsProduct | undefined;
    if (!existing) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    database.prepare("DELETE FROM cosycrafts_products WHERE id = ?").run(productId);
    await unlink(path.join(cosyCraftsImagesDirectory, existing.image_stored_name)).catch(() => undefined);
    writeAuditEvent({ actorUserId: user.id, action: "cosycrafts.product.delete", metadata: { productId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return accessErrorResponse(error) ?? NextResponse.json({ error: "Unable to delete the product." }, { status: 500 });
  }
}
