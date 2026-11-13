/** Sends photos from the browser to storage. */

import type { UploadTarget } from './types';

/** One request, reporting the bytes sent so far (fetch cannot report upload progress). */
function put(url: string, headers: Record<string, string>, body: Blob, onProgress: (sent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('The upload was interrupted. Please check your connection.'));
    xhr.send(body);
  });
}

/** Sends a file to the target, in parts when it is larger than the target takes at once. */
export async function uploadFile(target: UploadTarget, file: File, onProgress: (fraction: number) => void = () => {}): Promise<void> {
  const partBytes = target.partBytes && file.size > target.partBytes ? target.partBytes : file.size;
  const parts = partBytes > 0 ? Math.ceil(file.size / partBytes) : 1;
  for (let part = 0; part < parts; part++) {
    const start = part * partBytes;
    const url = parts > 1 ? `${target.url}${target.url.includes('?') ? '&' : '?'}part=${part}&parts=${parts}` : target.url;
    await put(url, target.headers, file.slice(start, start + partBytes), (sent) => onProgress(file.size ? (start + sent) / file.size : 1));
  }
}
