import { type FormEvent, useState } from 'react'
import type { Schemas } from '@/api/client'
import { useCompany, useCreateCompany, useUpdateCompany } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { href, navigate } from '@/router'

type CompanyInput = Schemas['CompanyInput']
type Field = keyof CompanyInput

const FIELDS: ReadonlyArray<{ key: Field; label: string; type?: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'website', label: 'Website', type: 'url' },
  { key: 'industry', label: 'Industry' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
]

export function NewCompanyPage() {
  const create = useCreateCompany()
  return (
    <CompanyForm
      title="New Company"
      submitLabel="Create Company"
      initial={{ name: '' }}
      cancelHref={href({ page: 'companies' })}
      pending={create.isPending}
      error={create.error}
      onSubmit={(input) => create.mutate(input, { onSuccess: (c) => navigate({ page: 'company', id: c.id }) })}
    />
  )
}

export function EditCompanyPage({ id }: { id: string }) {
  const company = useCompany(id)
  const update = useUpdateCompany(id)
  if (company.isPending) return null
  if (company.isError) return <p className="text-destructive">{company.error.message}</p>
  return (
    <CompanyForm
      title={`Edit ${company.data.name}`}
      submitLabel="Save"
      initial={company.data}
      cancelHref={href({ page: 'company', id })}
      pending={update.isPending}
      error={update.error}
      onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate({ page: 'company', id }) })}
    />
  )
}

interface FormProps {
  title: string
  submitLabel: string
  initial: CompanyInput
  cancelHref: string
  pending: boolean
  error: Error | null
  onSubmit: (input: CompanyInput) => void
}

function CompanyForm({ title, submitLabel, initial, cancelHref, pending, error, onSubmit }: FormProps) {
  const [values, setValues] = useState<Record<Field, string>>(() => ({
    name: initial.name,
    website: initial.website ?? '',
    industry: initial.industry ?? '',
    phone: initial.phone ?? '',
    city: initial.city ?? '',
    country: initial.country ?? '',
  }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    // A blank optional field is left out, which clears it on an edit.
    const input: CompanyInput = { name: values.name.trim() }
    for (const { key } of FIELDS) {
      const value = values[key].trim()
      if (key !== 'name' && value) input[key] = value
    }
    onSubmit(input)
  }

  return (
    <section className="flex max-w-xl flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">{title}</h1>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        {FIELDS.map(({ key, label, type }) => (
          <div key={key} className="flex flex-col gap-1.5">
            <Label htmlFor={`company-${key}`}>{label}</Label>
            <Input
              id={`company-${key}`}
              type={type ?? 'text'}
              required={key === 'name'}
              value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
            />
          </div>
        ))}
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
