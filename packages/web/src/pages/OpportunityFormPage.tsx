import { type FormEvent, type ReactNode, useState } from 'react'
import type { Schemas } from '@/api/client'
import {
  useCompanies,
  useCompanyContacts,
  useCreateOpportunity,
  useOpportunity,
  useOpportunityContacts,
  useStages,
  useUpdateOpportunity,
  useWorkspaceUsers,
} from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { contactName } from '@/lib/contact'
import { amountInputValue, parseAmount } from '@/lib/money'
import { href, navigate } from '@/router'

type Workspace = Schemas['Workspace']

export function NewOpportunityPage({ user, workspace }: { user: Schemas['User']; workspace: Workspace }) {
  const create = useCreateOpportunity()
  const stages = useStages()
  if (stages.isPending) return null
  const allStages = stages.data ?? []
  return (
    <OpportunityForm
      title="New Opportunity"
      submitLabel="Create Opportunity"
      workspace={workspace}
      initial={{ name: '', amount: '', expectedCloseDate: '', companyId: '', ownerId: user.id }}
      // The Stage is chosen at creation; a Closed Stage backfills an Opportunity that already closed (Closed Date: today).
      stages={allStages}
      initialStageId={allStages.find((s) => s.kind === 'open')?.id ?? ''}
      cancelHref={href({ page: 'opportunities' })}
      pending={create.isPending}
      error={create.error}
      onSubmit={(input, stageId) =>
        create.mutate({ ...input, stageId }, { onSuccess: (o) => navigate({ page: 'opportunity', id: o.id }) })
      }
    />
  )
}

export function EditOpportunityPage({ id, workspace }: { id: string; workspace: Workspace }) {
  const opportunity = useOpportunity(id)
  const update = useUpdateOpportunity(id)
  if (opportunity.isPending) return null
  if (opportunity.isError) return <p className="text-destructive">{opportunity.error.message}</p>
  const o = opportunity.data
  return (
    <OpportunityForm
      title={`Edit ${o.name}`}
      submitLabel="Save"
      workspace={workspace}
      initial={{ ...o, amount: amountInputValue(o.amount, workspace.currency) }}
      cancelHref={href({ page: 'opportunity', id })}
      warning={(companyId) => <UnlinkWarning opportunity={o} newCompanyId={companyId} />}
      pending={update.isPending}
      error={update.error}
      onSubmit={(input) => update.mutate(input, { onSuccess: () => navigate({ page: 'opportunity', id }) })}
    />
  )
}

interface Values {
  name: string
  /** As typed, in major units (e.g. "1234.50"). */
  amount: string
  expectedCloseDate: string
  companyId: string
  ownerId: string
}

interface FormProps {
  title: string
  submitLabel: string
  workspace: Workspace
  initial: Values
  /** Offered only when creating. */
  stages?: ReadonlyArray<Schemas['Stage']>
  initialStageId?: string
  cancelHref: string
  /** Shown under the Company field for the currently chosen Company (editing only). */
  warning?: (companyId: string) => ReactNode
  pending: boolean
  error: Error | null
  onSubmit: (input: Schemas['OpportunityInput'], stageId: string) => void
}

function OpportunityForm(props: FormProps) {
  const { title, submitLabel, workspace, initial, stages, cancelHref, pending, error, onSubmit } = props
  const companies = useCompanies()
  const users = useWorkspaceUsers(workspace.id)
  const [values, setValues] = useState<Values>(initial)
  const [stageId, setStageId] = useState(props.initialStageId ?? '')
  const [problem, setProblem] = useState<string>()
  const set = (key: keyof Values) => (value: string) => setValues((v) => ({ ...v, [key]: value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const amount = parseAmount(values.amount, workspace.currency)
    if (amount === undefined) return setProblem(`Enter the Amount in ${workspace.currency}, e.g. 1250.00`)
    if (!values.companyId) return setProblem('Choose a Company')
    if (stages && !stageId) return setProblem('Choose a Stage')
    setProblem(undefined)
    const { name, expectedCloseDate, companyId, ownerId } = values
    onSubmit({ name: name.trim(), amount, expectedCloseDate, companyId, ownerId }, stageId)
  }

  return (
    <section className="flex max-w-xl flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">{title}</h1>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <Field id="opportunity-name" label="Name">
          <Input id="opportunity-name" required value={values.name} onChange={(e) => set('name')(e.target.value)} />
        </Field>
        <Field id="opportunity-amount" label={`Amount (${workspace.currency})`}>
          <Input
            id="opportunity-amount"
            aria-label="Amount"
            inputMode="decimal"
            required
            value={values.amount}
            onChange={(e) => set('amount')(e.target.value)}
          />
        </Field>
        <Field id="opportunity-close" label="Expected Close Date">
          <Input
            id="opportunity-close"
            type="date"
            required
            value={values.expectedCloseDate}
            onChange={(e) => set('expectedCloseDate')(e.target.value)}
          />
        </Field>
        <Field id="opportunity-company" label="Company">
          <Select value={values.companyId} onValueChange={set('companyId')}>
            <SelectTrigger id="opportunity-company" className="w-full">
              <SelectValue placeholder="Choose a Company" />
            </SelectTrigger>
            <SelectContent>
              {companies.data?.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {props.warning?.(values.companyId)}
        </Field>
        {stages && (
          <Field id="opportunity-stage" label="Stage">
            <Select value={stageId} onValueChange={setStageId}>
              <SelectTrigger id="opportunity-stage" className="w-full">
                <SelectValue placeholder="Choose a Stage" />
              </SelectTrigger>
              <SelectContent>
                {stages.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <Field id="opportunity-owner" label="Owner">
          <Select value={values.ownerId} onValueChange={set('ownerId')}>
            <SelectTrigger id="opportunity-owner" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {users.data?.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {problem && <p className="text-destructive">{problem}</p>}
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

/**
 * Warns, before saving, which linked Contacts a Company change will unlink:
 * every linked Contact works at the current Company, so all of them.
 */
function UnlinkWarning({ opportunity, newCompanyId }: { opportunity: Schemas['Opportunity']; newCompanyId: string }) {
  const links = useOpportunityContacts(opportunity.id)
  const contacts = useCompanyContacts(opportunity.companyId)
  if (newCompanyId === opportunity.companyId || !links.data?.length) return null
  const names = links.data.map((l) => {
    const contact = contacts.data?.find((c) => c.id === l.contactId)
    return contact ? contactName(contact) : l.contactId
  })
  return (
    <p role="alert" className="text-sm text-destructive">
      Changing the Company will unlink {names.join(', ')}.
    </p>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}
