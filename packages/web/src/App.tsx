import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { ApiError, getActingUser, setActingUser } from '@/api/client'
import { useMe } from '@/api/queries'
import { AppHeader } from '@/components/AppHeader'
import { LoginPage } from '@/pages/LoginPage'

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
      <main className="mx-auto max-w-6xl p-6" />
    </div>
  )
}
