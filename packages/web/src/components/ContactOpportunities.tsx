// The Opportunities a Contact is linked to, with the Contact Role in each.
import { useContactOpportunities, useContactRoles, useOpportunities } from '@/api/queries'
import { contactRoleLabel } from '@/lib/contactRole'
import { href } from '@/router'

export function ContactOpportunities({ contactId }: { contactId: string }) {
  const links = useContactOpportunities(contactId)
  const opportunities = useOpportunities()
  const contactRoles = useContactRoles()
  const nameOf = (id: string) => opportunities.data?.find((o) => o.id === id)?.name ?? id
  const roleOf = (id: string) => {
    const contactRole = contactRoles.data?.find((r) => r.id === id)
    return contactRole && contactRoleLabel(contactRole)
  }

  return (
    <section aria-labelledby="contact-opportunities" className="flex max-w-xl flex-col gap-2">
      <h2 id="contact-opportunities" className="font-heading text-lg font-semibold">
        Opportunities
      </h2>
      {links.isError && <p className="text-destructive">Could not load Opportunities: {links.error.message}</p>}
      {links.isSuccess && links.data.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
      <ul className="flex flex-col gap-1 text-sm">
        {links.data?.map((link) => (
          <li key={link.opportunityId}>
            <a className="font-medium hover:underline" href={href({ page: 'opportunity', id: link.opportunityId })}>
              {nameOf(link.opportunityId)}
            </a>
            <span className="text-muted-foreground"> · {roleOf(link.contactRoleId)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
