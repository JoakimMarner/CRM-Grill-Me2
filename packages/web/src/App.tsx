import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ApiError, getActingUser, type Schemas, setActingUser } from '@/api/client'
import { useMe } from '@/api/queries'
import { AppHeader } from '@/components/AppHeader'
import { BoardPage } from '@/pages/BoardPage'
import { CompaniesPage } from '@/pages/CompaniesPage'
import { EditCompanyPage, NewCompanyPage } from '@/pages/CompanyFormPage'
import { CompanyPage } from '@/pages/CompanyPage'
import { EditContactPage, NewContactPage } from '@/pages/ContactFormPage'
import { ContactPage } from '@/pages/ContactPage'
import { ContactsPage } from '@/pages/ContactsPage'
import { LoginPage } from '@/pages/LoginPage'
import { OpportunitiesPage } from '@/pages/OpportunitiesPage'
import { EditOpportunityPage, NewOpportunityPage } from '@/pages/OpportunityFormPage'
import { OpportunityPage } from '@/pages/OpportunityPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { type Route, useRoute } from '@/router'
import { ForecastPage } from '@/pages/ForecastPage'

export default function App() {
  const queryClient = useQueryClient()
  const [userId, setUserId] = useState(getActingUser)

  const signIn = (id: string) => {
    setActingUser(id)
    setUserId(id)
  }
  const signOut = () => {
    setActingUser(null)
    setUserId(null)
    queryClient.clear() // nothing from one Workspace may show in the next
  }

  if (userId === null) return <LoginPage onSignIn={signIn} />
  return <SignedIn userId={userId} onSignOut={signOut} />
}

function SignedIn({ userId, onSignOut }: { userId: string; onSignOut: () => void }) {
  const me = useMe(userId)
  const route = useRoute()

  // A stored User that no longer exists (e.g. after a reset): back to login.
  const unauthorized = me.error instanceof ApiError && me.error.status === 401
  useEffect(() => {
    if (unauthorized) onSignOut()
  }, [unauthorized, onSignOut])

  if (me.isPending) return null
  if (me.isError) return <p className="p-6 text-destructive">Could not load your Workspace: {me.error.message}</p>

  return (
    <div className="min-h-svh">
      <AppHeader user={me.data.user} workspace={me.data.workspace} onSignOut={onSignOut} />
      <main className="mx-auto max-w-6xl p-6">
        <Page route={route} user={me.data.user} workspace={me.data.workspace} />
      </main>
    </div>
  )
}

function Page({ route, user, workspace }: { route: Route; user: Schemas['User']; workspace: Schemas['Workspace'] }) {
  switch (route.page) {
    case 'companies':
      return <CompaniesPage />
    case 'newCompany':
      return <NewCompanyPage />
    case 'company':
      return <CompanyPage key={route.id} id={route.id} user={user} workspace={workspace} />
    case 'editCompany':
      return <EditCompanyPage key={route.id} id={route.id} />
    case 'contacts':
      return <ContactsPage />
    case 'newContact':
      return <NewContactPage key={route.companyId ?? ''} companyId={route.companyId} />
    case 'contact':
      return <ContactPage key={route.id} id={route.id} user={user} />
    case 'editContact':
      return <EditContactPage key={route.id} id={route.id} />
    case 'opportunities':
      return <OpportunitiesPage workspace={workspace} />
    case 'newOpportunity':
      return <NewOpportunityPage user={user} workspace={workspace} />
    case 'opportunity':
      return <OpportunityPage key={route.id} id={route.id} user={user} workspace={workspace} />
    case 'editOpportunity':
      return <EditOpportunityPage key={route.id} id={route.id} workspace={workspace} />
    case 'board':
      return <BoardPage workspace={workspace} />
    case 'forecast':
      return <ForecastPage workspace={workspace} />
    case 'settings':
      return <SettingsPage user={user} workspace={workspace} />
  }
}
