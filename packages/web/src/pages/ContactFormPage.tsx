import { type FormEvent, useState } from 'react'
import type { Schemas } from '@/api/client'
import { useCompanies, useContact, useCreateContact, useUpdateContact } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { contactName } from '@/lib/contact'
import { selectClass } from '@/lib/select'
import { href, navigate } from '@/router'

type ContactInput = Schemas['ContactInput']
type TextField = Exclude<keyof ContactInput, 'companyId'>

const FIELDS: ReadonlyArray<{ key: TextField; label: string; type?: string }> = [
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'jobTitle', label: 'Job title' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
]

export function NewContactPage({ companyId }: { companyId?: string }) {
  const create = useCreateContact()
  return (
    <ContactForm
      title="New Contact"
      submitLabel="Create Contact"
      initial={{ lastName: '', companyId: companyId ?? '' }}
      cancelHref={companyId ? href({ page: 'company', id: companyId }) : href({ page: 'contacts' })}
      pending={create.isPending}
      error={create.error}
      onSubmit={(input) => create.mutate(input, { onSuccess: (c) => navigate({ page: 'contact', id: c.id }) })}
    />
  )
}

export function EditContactPage({ id }: { id: string }) {
  const contact = useContact(id)
  const update = useUpdateContact(id)
  if (contact.isPending) return null
  if (contact.isError) return <p className="text-destructive">{contact.error.message}</p>
  return (
    <ContactForm
      title={`Edit ${contactName(contact.data)}`}
      submitLabel="Save"
      initial={contact.data}
      cancelHref={href({ page: 'contact', id })}
      pending={update.isPending}
      error={update.error}
      onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate({ page: 'contact', id }) })}
    />
  )
}

interface FormProps {
  title: string
  submitLabel: string
  initial: ContactInput
  cancelHref: string
  pending: boolean
  error: Error | null
  onSubmit: (input: ContactInput) => void
}

function ContactForm({ title, submitLabel, initial, cancelHref, pending, error, onSubmit }: FormProps) {
  const companies = useCompanies()
  const [companyId, setCompanyId] = useState(initial.companyId)
  const [values, setValues] = useState<Record<TextField, string>>(() => ({
    firstName: initial.firstName ?? '',
    lastName: initial.lastName,
    jobTitle: initial.jobTitle ?? '',
    email: initial.email ?? '',
    phone: initial.phone ?? '',
  }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // A blank optional field is left out, which clears it on an edit.
    const input: ContactInput = { lastName: values.lastName.trim(), companyId }
    for (const { key } of FIELDS) {
      const value = values[key].trim()
      if (key !== 'lastName' && value) input[key] = value
    }
    onSubmit(input)
  }

  const sortedCompanies = [...(companies.data ?? [])].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <section className="flex max-w-xl flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">{title}</h1>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {FIELDS.map(({ key, label, type }) => (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={`contact-${key}`}>{label}</Label>
            <Input
              id={`contact-${key}`}
              type={type ?? 'text'}
              required={key === 'lastName'}
              value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
            />
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="contact-companyId">Company</Label>
          <select
            id="contact-companyId"
            required
            className={selectClass}
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
          >
            <option value="" disabled>
              {companies.isPending ? 'Loading Companies…' : 'Choose a Company'}
            </option>
            {sortedCompanies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {error && <p className="text-destructive">Could not save: {error.message}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {submitLabel}
          </Button>
          <Button variant="outline" asChild>
            <a href={cancelHref}>Cancel</a>
          </Button>
        </div>
      </form>
    </section>
  )
}
