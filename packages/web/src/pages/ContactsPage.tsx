import { useMemo, useState } from 'react'
import { useCompanies, useContacts } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { contactName } from '@/lib/contact'
import { href } from '@/router'

/** Search happens in the browser (no server-side search in the MVP). */
export function ContactsPage() {
  const contacts = useContacts()
  const companies = useCompanies()
  const [search, setSearch] = useState('')

  const companyNames = useMemo(() => new Map(companies.data?.map((c) => [c.id, c.name])), [companies.data])
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (contacts.data ?? [])
      .map((contact) => ({ contact, name: contactName(contact) }))
      .filter(({ name }) => name.toLowerCase().includes(needle))
      .sort((a, b) => a.contact.lastName.localeCompare(b.contact.lastName, undefined, { sensitivity: 'base' }))
  }, [contacts.data, search])

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">Contacts</h1>
        <Button asChild>
          <a href={href({ page: 'newContact' })}>New Contact</a>
        </Button>
      </div>
      <Input
        aria-label="Search Contacts"
        placeholder="Search by name"
        className="max-w-sm"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {contacts.isError && <p className="text-destructive">Could not load Contacts: {contacts.error.message}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Job title</TableHead>
            <TableHead>Company</TableHead>
            <TableHead>Email</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map(({ contact, name }) => (
            <TableRow key={contact.id}>
              <TableCell>
                <a className="font-medium hover:underline" href={href({ page: 'contact', id: contact.id })}>
                  {name}
                </a>
              </TableCell>
              <TableCell>{contact.jobTitle}</TableCell>
              <TableCell>
                <a className="hover:underline" href={href({ page: 'company', id: contact.companyId })}>
                  {companyNames.get(contact.companyId)}
                </a>
              </TableCell>
              <TableCell>{contact.email}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {contacts.isSuccess && shown.length === 0 && (
        <p className="text-muted-foreground">{search ? 'No Contacts match your search.' : 'No Contacts yet.'}</p>
      )}
    </section>
  )
}
