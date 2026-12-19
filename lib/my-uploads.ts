// Builds uploaded from this browser, with their admin tokens, kept in localStorage.

export type MyUpload = {
  id: string;
  adminToken: string;
  appName: string;
  versionName: string | null;
  createdAt: string;
};

const KEY = "buildshare:my-uploads";

export function readMyUploads(): MyUpload[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addMyUpload(upload: MyUpload) {
  try {
    const list = [upload, ...readMyUploads().filter((u) => u.id !== upload.id)].slice(0, 50);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage blocked (private mode): the admin link is still shown on screen.
  }
}

export function removeMyUpload(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(readMyUploads().filter((u) => u.id !== id)));
  } catch {}
}

export function adminTokenFor(id: string): string | null {
  return readMyUploads().find((u) => u.id === id)?.adminToken ?? null;
}
