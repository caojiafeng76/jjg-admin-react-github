import Loading from '@ui/Loading'
import { lazy, Suspense } from 'react'

const LazyRouteErrorPage = lazy(() => import('@/pages/RouteErrorPage'))

export default function RouteErrorFallback() {
  return (
    <Suspense fallback={<Loading />}>
      <LazyRouteErrorPage />
    </Suspense>
  )
}
