import { redirect } from "next/navigation";

export default async function LegacyFolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  redirect(`/my-space/storage/folders/${folderId}`);
}
