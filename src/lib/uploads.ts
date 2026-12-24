import * as ImagePicker from "expo-image-picker";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { fetchAuthSession } from "aws-amplify/auth";
import { uploadData, getUrl } from "aws-amplify/storage";

import { assertPhoto } from "./moduleGuards";
export type PickedImage = { uri: string; mimeType: string; fileSize?: number };
export const testUploadsEnabled =
  Constants.expoConfig?.extra?.enableTestUploads === true;
const mimeExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export async function pickImages(max = 1): Promise<PickedImage[]> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: max > 1,
    selectionLimit: max,
    quality: 0.75,
  });
  if (picked.canceled) return [];
  return picked.assets.slice(0, max).map((asset) => {
    const mimeType =
      asset.mimeType ??
      (asset.fileName?.toLowerCase().endsWith(".png")
        ? "image/png"
        : asset.fileName?.toLowerCase().endsWith(".webp")
          ? "image/webp"
          : "image/jpeg");
    if (!mimeExtensions[mimeType] || (asset.fileSize ?? 0) > 8 * 1024 * 1024)
      throw new Error("Choose a JPG, PNG or WebP image up to 8 MB.");
    return { uri: asset.uri, mimeType, fileSize: asset.fileSize };
  });
}
export async function uploadPhoto(
  image: PickedImage,
  folder:
    | "profile-images"
    | "provider-services"
    | "provider-applications"
    | "booking-attachments",
) {
  if (
    (folder === "provider-applications" || folder === "booking-attachments") &&
    !testUploadsEnabled
  )
    throw new Error(
      "Private document uploads are restricted to the designated synthetic test backend until authorization is hardened.",
    );
  const ext = mimeExtensions[image.mimeType];
  if (!ext) throw new Error("Unsupported image format.");
  const { identityId, tokens } = await fetchAuthSession();
  if (!identityId || !tokens)
    throw new Error("Your session is not ready for uploads.");
  const response = await fetch(image.uri);
  const blob = await response.blob();
  assertPhoto(image.mimeType, blob.size);
  const path = `${folder}/${identityId}/${Crypto.randomUUID()}.${ext}`;
  await uploadData({
    path,
    data: blob,
    options: { contentType: image.mimeType },
  }).result;
  return path;
}
export async function photoUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  return (await getUrl({ path, options: { expiresIn: 900 } })).url.toString();
}
