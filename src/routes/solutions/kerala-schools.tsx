import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/solutions/kerala-schools')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/solutions/kerala-schools"!</div>
}
