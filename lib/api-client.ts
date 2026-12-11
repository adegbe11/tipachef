"use client";

// Browser helpers for the site's own JSON API (the session cookie goes along).

export async function api<T = Record<string, unknown>>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "No connection. Please try again." } as T & { error?: string } };
  }
}

/** Uploads one photo to the chef's folder and returns its public address. */
export async function uploadPhoto(file: File, kind: "avatar" | "cover" | "gallery" | "post" | "extra"): Promise<string> {
  const contentType = file.type || "image/jpeg";
  const link = await api<{ uploadUrl?: string; publicUrl?: string }>("/api/photos/upload-url", { method: "POST", body: { kind, contentType } });
  if (!link.ok || !link.data.uploadUrl || !link.data.publicUrl) throw new Error(link.data.error || "Upload failed. Please try again.");
  const put = await fetch(link.data.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file }).catch(() => null);
  if (!put?.ok) throw new Error(put?.status === 413 ? "That photo is too big. Use one under 12 MB." : "Upload failed. Please try again.");
  return link.data.publicUrl;
}

/** Sends the browser to Google; returns an error message when that can't start. */
export async function startGoogle(next: string): Promise<string | null> {
  const res = await api<{ url?: string }>(`/api/auth/google/start?next=${encodeURIComponent(next)}`);
  if (!res.ok || !res.data.url) return res.data.error ?? "Google sign-in isn't available right now.";
  window.location.href = res.data.url;
  return null;
}
