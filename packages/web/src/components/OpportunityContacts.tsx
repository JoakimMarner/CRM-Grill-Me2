// The Contacts linked to an Opportunity, each with its Contact Role: link a
// Contact of the Opportunity's Company, change a Contact Role, or unlink.
import { type FormEvent, useState } from 'react'
import type { Schemas } from '@/api/client'
import {
  useCompanyContacts,
  useContactRoles,
  useLinkContact,
  useOpportunityContacts,
  useSetContactRole,
  useUnlinkContact,
} from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { contactName } from '@/lib/contact'
import { contactRoleLabel } from '@/lib/contactRole'
import { href } from '@/router'

const selectClass = 'h-8 rounded-md border border-input bg-transparent px-2 text-sm'

export function OpportunityContacts({ opportunity }: { opportunity: Schemas['Opportunity'] }) {
  const links = useOpportunityContacts(opportunity.id)
  const contacts = useCompanyContacts(opportunity.companyId)
  const contactRoles = useContactRoles()
  const setRole = useSetContactRole(opportunity.id)
  const unlink = useUnlinkContact(opportunity.id)

  const contactById = new Map((contacts.data ?? []).map((c) => [c.id, c]))
  const linkedIds = new Set((links.data ?? []).map((l) => l.contactId))
  const unlinked = (contacts.data ?? []).filter((c) => !linkedIds.has(c.id))
  const failure = setRole.error ?? unlink.error

  return (
    <section aria-labelledby="opportunity-contacts" className="flex max-w-xl flex-col gap-2">
      <h2 id="opportunity-contacts" className="font-heading text-lg font-semibold">
        Contacts
      </h2>
      {links.isError && <p className="text-destructive">Could not load Contacts: {links.error.message}</p>}
      {links.isSuccess && links.data.length === 0 && (
        <p className="text-sm text-muted-foreground">No Contacts linked yet.</p>
      )}
      <ul className="flex flex-col gap-1 text-sm">
        {links.data?.map((link) => {
          const contact = contactById.get(link.contactId)
          const name = contact ? contactName(contact) : link.contactId
          return (
            <li key={link.contactId} className="flex items-center gap-3">
              <a className="font-medium hover:underline" href={href({ page: 'contact', id: link.contactId })}>
                {name}
              </a>
              <select
                aria-label={`Contact Role for ${name}`}
                className={selectClass}
                value={link.contactRoleId}
                onChange={(e) => setRole.mutate({ contactId: link.contactId, contactRoleId: e.target.value })}
              >
                {/* Only active Contact Roles can be chosen; a link keeps its Inactive one until changed. */}
                {contactRoles.data
                  ?.filter((r) => r.active || r.id === link.contactRoleId)
                  .map((r) => (
                    <option key={r.id} value={r.id} disabled={!r.active}>
                      {contactRoleLabel(r)}
                    </option>
                  ))}
              </select>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Unlink ${name}`}
                disabled={unlink.isPending}
                onClick={() => unlink.mutate(link.contactId)}
              >
                Unlink
              </Button>
            </li>
          )
        })}
      </ul>
      {failure && <p className="text-destructive">Could not save: {failure.message}</p>}
      {unlinked.length > 0 && contactRoles.data && (
        <LinkContactForm opportunityId={opportunity.id} contacts={unlinked} contactRoles={contactRoles.data} />
      )}
    </section>
  )
}

function LinkContactForm(props: {
  opportunityId: string
  contacts: ReadonlyArray<Schemas['Contact']>
  contactRoles: ReadonlyArray<Schemas['ContactRole']>
}) {
  const { opportunityId, contacts, contactRoles } = props
  const link = useLinkContact(opportunityId)
  const defaultRoleId = contactRoles.find((r) => r.isDefault)?.id ?? ''
  const [contactId, setContactId] = useState('')
  const [contactRoleId, setContactRoleId] = useState(defaultRoleId)
  // A Contact that was just linked drops out of the choices.
  const chosen = contacts.some((c) => c.id === contactId) ? contactId : ''

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!chosen) return
    link.mutate(
      { contactId: chosen, contactRoleId },
      {
        onSuccess: () => {
          setContactId('')
          setContactRoleId(defaultRoleId)
        },
      },
    )
  }

  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="link-contact">Contact to link</Label>
        <select id="link-contact" className={selectClass} value={chosen} onChange={(e) => setContactId(e.target.value)}>
          <option value="">Choose a Contact</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {contactName(c)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="link-role">Contact Role</Label>
        <select
          id="link-role"
          className={selectClass}
          value={contactRoleId}
          onChange={(e) => setContactRoleId(e.target.value)}
        >
          {contactRoles
            .filter((r) => r.active)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
        </select>
      </div>
      <Button type="submit" size="sm" disabled={!chosen || link.isPending}>
        Link
      </Button>
      {link.isError && <p className="w-full text-destructive">Could not link: {link.error.message}</p>}
    </form>
  )
}
