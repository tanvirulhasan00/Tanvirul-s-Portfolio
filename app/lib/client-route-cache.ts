interface RouteCacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const CLIENT_TTL_MS = 180_000; // 3 minutes
const CLIENT_STALE_MS = 30_000; // 30s background refresh

const routeCache = new Map<string, RouteCacheEntry<unknown>>();
const routeInFlight = new Map<string, Promise<unknown>>();

export function clearPublicClientCache(): void {
  routeCache.clear();
}

export function seedRouteCache<T>(key: string, data: T): void {
  const existing = routeCache.get(key);
  if (existing && Date.now() - existing.fetchedAt < CLIENT_STALE_MS) {
    return;
  }
  routeCache.set(key, { data, fetchedAt: Date.now() });
}

export async function cachedRouteLoader<T>(
  key: string,
  serverLoader: () => Promise<T>
): Promise<T> {
  const cached = routeCache.get(key) as RouteCacheEntry<T> | undefined;
  if (cached) {
    const age = Date.now() - cached.fetchedAt;
    if (age < CLIENT_TTL_MS) {
      if (age > CLIENT_STALE_MS && !routeInFlight.has(key)) {
        const bg = serverLoader()
          .then((fresh) => {
            routeCache.set(key, { data: fresh, fetchedAt: Date.now() });
            return fresh;
          })
          .catch(() => cached.data)
          .finally(() => routeInFlight.delete(key));
        routeInFlight.set(key, bg);
      }
      return cached.data;
    }
  }

  const existing = routeInFlight.get(key);
  if (existing) return existing as Promise<T>;

  const promise = serverLoader()
    .then((fresh) => {
      routeCache.set(key, { data: fresh, fetchedAt: Date.now() });
      return fresh;
    })
    .finally(() => {
      routeInFlight.delete(key);
    });

  routeInFlight.set(key, promise);
  return promise;
}
