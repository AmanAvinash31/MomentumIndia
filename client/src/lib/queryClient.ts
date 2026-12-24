import { QueryClient, QueryFunction } from "@tanstack/react-query";

// v1.4.185 §2.2: the __PORT_5000__ sentinel is gone. The API is
// served from the same origin as the app in every environment
// (dev proxy, production, Codespaces port-forward), so the base is
// always "" — there is no second port to point at.
export const API_BASE = "";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const headers: Record<string, string> = data ? { "Content-Type": "application/json" } : {};
  try {
    const token = localStorage.getItem("mi_manage_token");
    if (token) {
      headers["x-manage-token"] = token;
    }
  } catch {}

  const res = await fetch(`${API_BASE}${url}`, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
  });

  await throwIfResNotOk(res);
  return res;
}

/**
 * v1.4.185 §2.3 — tiered query defaults.
 *
 * ARCHIVAL: medal history, athlete profiles, the events directory —
 * data that changes only when a Games concludes or a new patch
 * ships. Never refetched on focus; effectively never stale.
 * LIVE: fixtures, the watch guide, polls — data that moves during
 * the day. Refetched every minute and on window focus.
 * The client default is ARCHIVAL (the pre-185 behaviour); live
 * pages opt into LIVE per query.
 */
export const QUERY_PRESETS = {
  ARCHIVAL: {
    refetchInterval: false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    retry: false,
  },
  LIVE: {
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 60_000,
    retry: false,
  },
} as const;

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(`${API_BASE}${buildQueryUrl(queryKey)}`);

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

/**
 * v1.4.185 §2.4 — builds the request URL from a query key.
 * String/number segments join as path segments (the pre-185
 * behaviour); a trailing plain-object segment is serialised to a
 * query string, so ["/api/events", { sport: "Hockey", state: "UP" }]
 * fetches "/api/events?sport=Hockey&state=UP". Null/undefined
 * values are skipped; arrays repeat the key.
 */
export function buildQueryUrl(queryKey: readonly unknown[]): string {
  const segments: string[] = [];
  let params: Record<string, unknown> | null = null;
  for (const part of queryKey) {
    if (part !== null && typeof part === "object" && !Array.isArray(part)) {
      params = part as Record<string, unknown>;
    } else if (part !== undefined && part !== null && part !== "") {
      segments.push(String(part));
    }
  }
  let url = segments.join("/");
  if (params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const v of value) search.append(key, String(v));
      } else {
        search.set(key, String(value));
      }
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
  }
  return url;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      ...QUERY_PRESETS.ARCHIVAL,
    },
    mutations: {
      retry: false,
    },
  },
});

// Mounted event surfaces must not inherit the archival Infinity default.
for(const path of ["/api/events","/api/events/directory","/api/home-calendar","/api/events/meta"]){
  queryClient.setQueryDefaults([path],{staleTime:300_000,refetchOnWindowFocus:true,refetchInterval:300_000});
}
