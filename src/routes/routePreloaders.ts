const routePreloaders = new Map<string, () => Promise<unknown>>()

export function registerRoutePreloader(
  path: string,
  preload: () => Promise<unknown>,
) {
  const normalizedKey = path.replace(/^\/+/, '')
  if (!normalizedKey)
    return
  routePreloaders.set(normalizedKey, preload)
}

export function preloadRouteByKey(menuKey: string) {
  const normalizedKey = menuKey.replace(/^\/+/, '')
  const preload = routePreloaders.get(normalizedKey)
  if (!preload)
    return undefined
  return preload().catch(() => undefined)
}
