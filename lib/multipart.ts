// Uploads a file to R2 in parallel parts using presigned URLs.
// Each part retries on its own, so a network blip doesn't restart a 300 MB upload.

export type UploadedPart = { PartNumber: number; ETag: string };

type Options = {
  file: File;
  urls: string[];
  partSize: number;
  concurrency: number;
  signal: AbortSignal;
  onProgress: (uploadedBytes: number) => void;
};

const MAX_RETRIES = 5;

export async function uploadParts({
  file,
  urls,
  partSize,
  concurrency,
  signal,
  onProgress,
}: Options): Promise<UploadedPart[]> {
  const loaded = new Array<number>(urls.length).fill(0);
  const report = () => onProgress(loaded.reduce((a, b) => a + b, 0));
  const results: UploadedPart[] = [];
  let next = 0;

  async function worker() {
    while (next < urls.length) {
      const index = next++;
      const blob = file.slice(index * partSize, Math.min(file.size, (index + 1) * partSize));
      for (let attempt = 0; ; attempt++) {
        try {
          const etag = await putPart(urls[index], blob, signal, (n) => {
            loaded[index] = n;
            report();
          });
          results.push({ PartNumber: index + 1, ETag: etag });
          break;
        } catch (err) {
          loaded[index] = 0;
          report();
          if (signal.aborted) throw new DOMException("Upload cancelled", "AbortError");
          if (attempt >= MAX_RETRIES) throw err;
          // 1s, 2s, 4s, 8s, 16s: rides out short network drops.
          await sleep(1000 * 2 ** attempt, signal);
        }
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  return results.sort((a, b) => a.PartNumber - b.PartNumber);
}

function putPart(
  url: string,
  blob: Blob,
  signal: AbortSignal,
  onLoaded: (bytes: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onLoaded(e.loaded);
    xhr.onload = () => {
      const etag = xhr.getResponseHeader("ETag");
      if (xhr.status >= 200 && xhr.status < 300 && etag) {
        onLoaded(blob.size);
        resolve(etag);
      } else if (xhr.status >= 200 && xhr.status < 300) {
        reject(new Error("Storage did not return an ETag. Check the bucket CORS ExposeHeaders."));
      } else {
        reject(new Error(`Part upload failed (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading."));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.send(blob);
  });
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Upload cancelled", "AbortError"));
      },
      { once: true },
    );
  });
}
