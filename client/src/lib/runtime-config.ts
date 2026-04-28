const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

export function withApiBase(path: string): string {
  if (!path) {
    return path;
  }

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  const normalizedPath = normalizePath(path);
  if (!apiBaseUrl) {
    return normalizedPath;
  }

  if (normalizedPath.startsWith("/api/") || normalizedPath === "/api") {
    return `${apiBaseUrl}${normalizedPath}`;
  }

  if (normalizedPath.startsWith("/objects/")) {
    return `${apiBaseUrl}${normalizedPath}`;
  }

  return normalizedPath;
}

export function getObjectUrl(path: string): string {
  return withApiBase(path);
}

export function getStoredProfileImageUrl(profileImage?: string | null): string | undefined {
  if (!profileImage) {
    return undefined;
  }

  if (profileImage.includes(":")) {
    const [, objectId] = profileImage.split(":");
    return getObjectUrl(`/objects/uploads/${objectId}`);
  }

  return profileImage;
}

export function installRelativeUrlFetchShim() {
  const originalFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === "string") {
      return originalFetch(withApiBase(input), init);
    }

    if (input instanceof URL) {
      return originalFetch(input, init);
    }

    if (input instanceof Request) {
      const requestUrl = input.url;
      const origin = window.location.origin;

      if (requestUrl.startsWith(`${origin}/api/`) || requestUrl.startsWith(`${origin}/objects/`)) {
        return originalFetch(new Request(withApiBase(requestUrl.slice(origin.length)), input), init);
      }
    }

    return originalFetch(input, init);
  };
}
