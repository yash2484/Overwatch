// `BASE_URL` is "/" for a normal build and "/<repo>/" for a GitHub Pages project site,
// so deriving from it keeps the snapshot's data URLs correct under a path prefix. A bare
// "/api" would resolve against the domain root and 404 on Pages.
const BASE = import.meta.env.VITE_API_URL ?? `${import.meta.env.BASE_URL}api`;

/** True when this build reads a pre-exported snapshot instead of a live API (GitHub Pages).
 *
 * A static host cannot serve `/aois` as JSON while `/aois/` also has to be a directory
 * holding `/aois/porto-alegre/detections` — one path cannot be both a file and a folder.
 * The snapshot therefore writes `aois.json` and `aois/<slug>/detections.json`, and the
 * client appends the extension. Live builds append nothing and hit the real routes.
 */
export const IS_SNAPSHOT = import.meta.env.VITE_STATIC_SNAPSHOT === "true";

const suffix = (ext: string) => (IS_SNAPSHOT ? ext : "");

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}${suffix(".json")}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    // The backend's structured envelope: { error: { code, message, detail } }.
    const body = await response.json().catch(() => null);
    const err = body?.error;
    throw new ApiError(
      response.status,
      err?.code ?? "unknown",
      err?.message ?? response.statusText,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const sceneImageUrl = (sceneId: number) =>
  `${BASE}/scenes/${sceneId}/image${suffix(".png")}`;
