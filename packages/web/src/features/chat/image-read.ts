/**
 * Reads one file (or blob) as a base64 data URL. Resolves to null on a read error rather than
 * rejecting, so one unreadable file cannot drop the rest of a batch — the caller stages what
 * it could read and the picture that failed is simply not there.
 */
export function readDataUrl(file: File | Blob): Promise<string | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
