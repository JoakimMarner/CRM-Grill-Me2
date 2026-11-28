import { mayDelete } from '@crm/domain/access'
import { ApiError, type Schemas } from '@/api/client'
import { useCompany, useDeleteCompany, useUsers } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { navigate } from '@/router'

const FIELDS = [
  { key: 'website', label: 'Website' },
  { key: 'industry', label: 'Industry' },
  { key: 'phone', label: 'Phone' },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
] as const

export function CompanyPage({ id, user }: { id: string; user: Schemas['User'] }) {
  const company = useCompany(id)
  const users = useUsers()
  const remove = useDeleteCompany(id)

  if (company.isPending) return null
  if (company.isError) {
    const notFound = company.error instanceof ApiError && company.error.status === 404
    return <p className="text-destructive">{notFound ? 'This Company does not exist.' : company.error.message}</p>
  }

  const c = company.data
  const creator = users.data?.find((u) => u.user.id === c.createdBy)?.user.name

  const onDelete = () => {
    if (!window.confirm(`Delete ${c.name}? This cannot be undone.`)) return
    remove.mutate(undefined, { onSuccess: () => navigate({ page: 'companies' }) })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">{c.name}</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate({ page: 'editCompany', id })}>
            Edit
          </Button>
          {/* The API enforces the same rule; this only hides what would be refused. */}
          {mayDelete(user, c) && (
            <Button variant="destructive" onClick={onDelete} disabled={remove.isPending}>
              Delete
            </Button>
          )}
        </div>
      </div>
      {remove.isError && <p className="text-destructive">Could not delete: {remove.error.message}</p>}
      <dl className="grid max-w-xl grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
        {FIELDS.map(({ key, label }) => (
          <div key={key} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{c[key] ?? '–'}</dd>
          </div>
        ))}
      </dl>
      {creator && <p className="text-sm text-muted-foreground">Created by {creator}</p>}
    </section>
  )
}
