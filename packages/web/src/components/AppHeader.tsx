import { mayConfigure } from '@crm/domain/access'
import type { Schemas } from '@/api/client'
import { Button } from '@/components/ui/button'
import { href } from '@/router'

interface Props {
  user: Schemas['User']
  workspace: Schemas['Workspace']
  onSignOut: () => void
}

/** Shows who is signed in and in which Workspace, so demo personas aren't confused. */
export function AppHeader({ user, workspace, onSignOut }: Props) {
  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <div className="flex items-center gap-6">
          <span data-testid="workspace-name" className="font-heading text-lg font-semibold">
            {workspace.name}
          </span>
          <nav className="flex gap-4 text-sm">
            <a className="hover:underline" href={href({ page: 'companies' })}>
              Companies
            </a>
            <a className="hover:underline" href={href({ page: 'contacts' })}>
              Contacts
            </a>
            <a className="hover:underline" href={href({ page: 'opportunities' })}>
              Opportunities
            </a>
            <a className="hover:underline" href={href({ page: 'board' })}>
              Board
            </a>
            <a className="hover:underline" href={href({ page: 'forecast' })}>
              Forecast
            </a>
            {/* The API refuses configuration changes from non-Admins; this only hides the area. */}
            {mayConfigure(user) && (
              <a className="hover:underline" href={href({ page: 'settings' })}>
                Settings
              </a>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>
            <span data-testid="user-name">{user.name}</span>
            {user.isAdmin && <span className="text-muted-foreground"> · Admin</span>}
          </span>
          <Button variant="outline" size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    </header>
  )
}
