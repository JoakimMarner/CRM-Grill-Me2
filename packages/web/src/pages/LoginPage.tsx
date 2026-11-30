import { useState } from 'react'
import { useUsers } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Demo login: pick a seeded User, no password. */
export function LoginPage({ onSignIn }: { onSignIn: (userId: string) => void }) {
  const users = useUsers()
  const [selected, setSelected] = useState<string>()

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign in to the CRM</CardTitle>
          <CardDescription>Demo login: choose who you are.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              if (selected) onSignIn(selected)
            }}
          >
            <Select value={selected ?? ''} onValueChange={setSelected} disabled={!users.data}>
              <SelectTrigger aria-label="Sign in as" className="w-full">
                <SelectValue placeholder={users.isError ? 'Could not load Users' : 'Choose a User'} />
              </SelectTrigger>
              <SelectContent>
                {users.data?.map(({ user, workspace }) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name} ({workspace.name}){user.isAdmin ? ' · Admin' : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit" disabled={!selected}>
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
