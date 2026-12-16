/**
 * The name of an uploaded file. The mobile app's networking library percent-encodes it ("My%20Resume.pdf"), so names
 * from the app are decoded. Browsers send the name as is, where a "%" is simply part of the name.
 */
export function uploadedFileName(originalName: string, percentEncoded: boolean): string {
  if (!percentEncoded) return originalName;
  try {
    return decodeURIComponent(originalName);
  } catch {
    return originalName;
  }
}
