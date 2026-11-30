import { mayDelete } from '@crm/domain/access'
import { ApiError, type Schemas } from '@/api/client'
import { useCompany, useContact, useDeleteContact, useUsers } from '@/api/queries'
import { ContactOpportunities } from '@/components/ContactOpportunities'
import { NotesTimeline } from '@/components/NotesTimeline'
import { Button } from '@/components/ui/button'
import { contactName } from '@/lib/contact'
import { href, navigate } from '@/router'

const FIELDS = [
  { key: 'jobTitle', label: 'Job title' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
] as const

export function ContactPage({ id, user }: { id: string; user: Schemas['User'] }) {
  const contact = useContact(id)
  const remove = useDeleteContact(id)

  if (contact.isPending) return null
  if (contact.isError) {
    const notFound = contact.error instanceof ApiError && contact.error.status === 404
    return <p className="text-destructive">{notFound ? 'This Contact does not exist.' : contact.error.message}</p>
  }

  const c = contact.data
  const name = contactName(c)

  const onDelete = () => {
    if (!window.confirm(`Delete ${name}? This cannot be undone.`)) return
    remove.mutate(undefined, { onSuccess: () => navigate({ page: 'contacts' }) })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">{name}</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate({ page: 'editContact', id })}>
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
        <dt className="text-muted-foreground">Company</dt>
        <dd>
          <CompanyLink id={c.companyId} />
        </dd>
        {FIELDS.map(({ key, label }) => (
          <div key={key} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>{c[key] ?? '–'}</dd>
          </div>
        ))}
      </dl>
      <CreatedBy userId={c.createdBy} />
      <ContactOpportunities contactId={id} />
      <NotesTimeline parentType="contact" parentId={id} workspaceId={user.workspaceId} />
    </section>
  )
}

function CompanyLink({ id }: { id: string }) {
  const company = useCompany(id)
  return (
    <a className="hover:underline" href={href({ page: 'company', id })}>
      {company.data?.name ?? '…'}
    </a>
  )
}

function CreatedBy({ userId }: { userId: string }) {
  const users = useUsers()
  const creator = users.data?.find((u) => u.user.id === userId)?.user.name
  return creator ? <p className="text-sm text-muted-foreground">Created by {creator}</p> : null
}
