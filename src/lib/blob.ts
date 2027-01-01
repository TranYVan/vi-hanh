const CHUNK = 0x8000;
export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}
export const base64ToBlob = (base64: string, type: string) => new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type });
