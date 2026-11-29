import { CURRENCIES } from '@crm/domain/currencies'
import { mayConfigure } from '@crm/domain/access'
import { useState } from 'react'
import { ApiError, type Schemas } from '@/api/client'
import {
  useAddContactRole,
  useAddStage,
  useContactRoles,
  useOpportunities,
  useRenameContactRole,
  useSetContactRoleActive,
  useReorderStages,
  useRemoveStage,
  useStages,
  useUpdateStage,
  useUpdateWorkspace,
} from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatAmount } from '@/lib/money'

interface Props {
  user: Schemas['User']
  workspace: Schemas['Workspace']
}

/** Admin settings: the Workspace's name and currency, its Pipeline and its Contact Roles. */
export function SettingsPage({ user, workspace }: Props) {
  // The API refuses configuration changes from non-Admins; this only hides the area.
  if (!mayConfigure(user)) return <p className="text-muted-foreground">Only Admins can change settings.</p>
  return (
    <section className="flex flex-col gap-8">
      <h1 className="font-heading text-2xl font-semibold">Settings</h1>
      <WorkspaceSettings key={`${workspace.name}:${workspace.currency}`} workspace={workspace} />
      <PipelineSettings />
      <ContactRoleSettings />
    </section>
  )
}

const selectClass = 'h-9 rounded-md border bg-transparent px-3 text-sm'

/** A readable message for a configuration error the API answered with. */
const errorMessage = (error: Error) => {
  const body = error instanceof ApiError ? (error.body as { _tag?: string; name?: string; opportunities?: number }) : undefined
  switch (body?._tag) {
    case 'StageNameTaken':
      return `Another Stage is already called "${body.name}".`
    case 'ClosedStageProbabilityFixed':
      return 'The Win Probability of Won, Lost and Cancelled is fixed.'
    case 'ClosedStageNotRemovable':
      return 'Won, Lost and Cancelled can be renamed but not removed.'
    case 'LastOpenStage':
      return 'The Pipeline needs at least one Open Stage.'
    case 'TargetStageRequired':
      return `Choose a Stage to move its ${body.opportunities} Opportunities to.`
    case 'StageOrderMismatch':
      return 'The Pipeline changed meanwhile; reload and try again.'
    case 'ContactRoleNameTaken':
      return `Another Contact Role, active or inactive, is already called "${body.name}".`
    case 'StakeholderNotDeactivatable':
      return 'Stakeholder is the default Contact Role and stays active.'
    case 'Forbidden':
      return 'Only Admins can change settings.'
  }
  return error instanceof ApiError && error.status === 400 ? 'Please check the values.' : error.message
}

function WorkspaceSettings({ workspace }: { workspace: Schemas['Workspace'] }) {
  const update = useUpdateWorkspace()
  const [name, setName] = useState(workspace.name)
  const [currency, setCurrency] = useState(workspace.currency)
  const unchanged = name === workspace.name && currency === workspace.currency
  return (
    <section aria-labelledby="settings-workspace" className="flex flex-col gap-3">
      <h2 id="settings-workspace" className="font-heading text-lg font-semibold">
        Workspace
      </h2>
      <form
        className="flex max-w-md flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          update.mutate({ name, currency: currency as Schemas['WorkspaceInput']['currency'] })
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="workspace-name">Workspace name</Label>
          <Input id="workspace-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="workspace-currency">Currency</Label>
          <select
            id="workspace-currency"
            className={selectClass}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {currency !== workspace.currency && (
          <p role="alert" className="rounded-md border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
            Amounts are relabelled, not converted: {formatAmount(100000, workspace.currency)} becomes{' '}
            {formatAmount(100000, currency)}.
          </p>
        )}
        <div>
          <Button type="submit" disabled={unchanged || update.isPending}>
            Save Workspace
          </Button>
        </div>
        {update.isError && <p className="text-destructive">Could not save: {errorMessage(update.error)}</p>}
      </form>
    </section>
  )
}

function PipelineSettings() {
  const stages = useStages()
  const opportunities = useOpportunities()
  const reorder = useReorderStages()
  if (stages.isPending) return null
  if (stages.isError) return <p className="text-destructive">Could not load the Pipeline: {stages.error.message}</p>

  const openIds = stages.data.filter((s) => s.kind === 'open').map((s) => s.id)
  const move = (id: string, by: -1 | 1) => {
    const i = openIds.indexOf(id)
    const next = [...openIds]
    ;[next[i], next[i + by]] = [next[i + by]!, next[i]!]
    reorder.mutate(next)
  }

  return (
    <section aria-labelledby="settings-pipeline" className="flex flex-col gap-3">
      <h2 id="settings-pipeline" className="font-heading text-lg font-semibold">
        Pipeline
      </h2>
      <p className="text-sm text-muted-foreground">
        Open Stages come first, in this order; Won, Lost and Cancelled always follow and can only be renamed.
      </p>
      <ol className="flex flex-col gap-2">
        {stages.data.map((s) => (
          <StageRow
            key={`${s.id}:${s.name}:${s.winProbability}`}
            stage={s}
            stages={stages.data}
            held={opportunities.data?.filter((o) => o.stageId === s.id).length ?? 0}
            openIndex={openIds.indexOf(s.id)}
            openCount={openIds.length}
            onMove={(by) => move(s.id, by)}
            moving={reorder.isPending}
          />
        ))}
      </ol>
      {reorder.isError && <p className="text-destructive">Could not reorder: {errorMessage(reorder.error)}</p>}
      <AddStageForm />
    </section>
  )
}

interface StageRowProps {
  stage: Schemas['Stage']
  stages: ReadonlyArray<Schemas['Stage']>
  /** How many Opportunities sit in this Stage. */
  held: number
  /** Position among the Open Stages; -1 for a Closed Stage. */
  openIndex: number
  openCount: number
  onMove: (by: -1 | 1) => void
  moving: boolean
}

function StageRow({ stage, stages, held, openIndex, openCount, onMove, moving }: StageRowProps) {
  const update = useUpdateStage()
  const remove = useRemoveStage()
  const [name, setName] = useState(stage.name)
  const [winProbability, setWinProbability] = useState(String(stage.winProbability))
  const [removing, setRemoving] = useState(false)
  const [targetStageId, setTargetStageId] = useState('')
  const open = stage.kind === 'open'
  const unchanged = name === stage.name && winProbability === String(stage.winProbability)
  const error = update.error ?? remove.error

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          update.mutate({ id: stage.id, input: { name, winProbability: Number(winProbability) } })
        }}
      >
        <Input
          aria-label={`Name of ${stage.name}`}
          required
          className="w-56"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          aria-label={`Win Probability of ${stage.name}`}
          type="number"
          min={0}
          max={100}
          step={1}
          required
          disabled={!open}
          title={open ? undefined : 'Fixed for Closed Stages'}
          className="w-20"
          value={winProbability}
          onChange={(e) => setWinProbability(e.target.value)}
        />
        <span className="text-sm text-muted-foreground">%</span>
        <Button type="submit" variant="outline" size="sm" aria-label={`Save ${stage.name}`} disabled={unchanged || update.isPending}>
          Save
        </Button>
        {open && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Move ${stage.name} up`}
              disabled={moving || openIndex === 0}
              onClick={() => onMove(-1)}
            >
              ↑
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Move ${stage.name} down`}
              disabled={moving || openIndex === openCount - 1}
              onClick={() => onMove(1)}
            >
              ↓
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Remove ${stage.name}`}
              disabled={openCount === 1}
              onClick={() => setRemoving(true)}
            >
              Remove
            </Button>
          </>
        )}
        {!open && <span className="text-sm text-muted-foreground">Closed Stage</span>}
      </form>
      {removing && (
        <form
          className="flex flex-wrap items-center gap-2 text-sm"
          onSubmit={(e) => {
            e.preventDefault()
            remove.mutate({ id: stage.id, ...(held > 0 ? { targetStageId } : {}) })
          }}
        >
          {held > 0 ? (
            <>
              <Label htmlFor={`remove-target-${stage.id}`}>Move its Opportunities to</Label>
              <select
                id={`remove-target-${stage.id}`}
                required
                className={selectClass}
                value={targetStageId}
                onChange={(e) => setTargetStageId(e.target.value)}
              >
                <option value="" disabled>
                  Choose a Stage
                </option>
                {stages
                  .filter((s) => s.id !== stage.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
              <span className="text-muted-foreground">
                ({held} {held === 1 ? 'Opportunity' : 'Opportunities'})
              </span>
            </>
          ) : (
            <span>No Opportunities are in this Stage.</span>
          )}
          <Button type="submit" variant="destructive" size="sm" disabled={remove.isPending}>
            Confirm removal
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(false)}>
            Cancel
          </Button>
        </form>
      )}
      {error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
    </li>
  )
}

function AddStageForm() {
  const add = useAddStage()
  const [name, setName] = useState('')
  const [winProbability, setWinProbability] = useState('')
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate(
          { name, winProbability: Number(winProbability) },
          {
            onSuccess: () => {
              setName('')
              setWinProbability('')
            },
          },
        )
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-stage-name">New Stage name</Label>
        <Input id="new-stage-name" required className="w-56" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-stage-probability">New Stage Win Probability</Label>
        <Input
          id="new-stage-probability"
          type="number"
          min={0}
          max={100}
          step={1}
          required
          className="w-24"
          value={winProbability}
          onChange={(e) => setWinProbability(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={add.isPending}>
        Add Stage
      </Button>
      {add.isError && <p className="w-full text-destructive">Could not add: {errorMessage(add.error)}</p>}
    </form>
  )
}

function ContactRoleSettings() {
  const contactRoles = useContactRoles()
  if (contactRoles.isPending) return null
  if (contactRoles.isError) return <p className="text-destructive">Could not load Contact Roles: {contactRoles.error.message}</p>
  return (
    <section aria-labelledby="settings-contact-roles" className="flex flex-col gap-3">
      <h2 id="settings-contact-roles" className="font-heading text-lg font-semibold">
        Contact Roles
      </h2>
      <p className="text-sm text-muted-foreground">
        Inactive Contact Roles can't be chosen for new links, but stay on the links that carry them. Stakeholder is
        the default and always active.
      </p>
      <ul className="flex flex-col gap-2">
        {contactRoles.data.map((r) => (
          <ContactRoleRow key={`${r.id}:${r.name}`} contactRole={r} />
        ))}
      </ul>
      <AddContactRoleForm />
    </section>
  )
}

function ContactRoleRow({ contactRole }: { contactRole: Schemas['ContactRole'] }) {
  const rename = useRenameContactRole()
  const setActive = useSetContactRoleActive()
  const [name, setName] = useState(contactRole.name)
  const error = rename.error ?? setActive.error
  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          rename.mutate({ id: contactRole.id, name })
        }}
      >
        <Input
          aria-label={`Name of ${contactRole.name}`}
          required
          className="w-56"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          aria-label={`Save ${contactRole.name}`}
          disabled={name === contactRole.name || rename.isPending}
        >
          Save
        </Button>
        {contactRole.isDefault ? (
          <span className="text-sm text-muted-foreground">Default</span>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`${contactRole.active ? 'Deactivate' : 'Reactivate'} ${contactRole.name}`}
            disabled={setActive.isPending}
            onClick={() => setActive.mutate({ id: contactRole.id, active: !contactRole.active })}
          >
            {contactRole.active ? 'Deactivate' : 'Reactivate'}
          </Button>
        )}
        {!contactRole.active && <span className="text-sm text-muted-foreground">(inactive)</span>}
      </form>
      {error && <p className="text-sm text-destructive">{errorMessage(error)}</p>}
    </li>
  )
}

function AddContactRoleForm() {
  const add = useAddContactRole()
  const [name, setName] = useState('')
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate(name, { onSuccess: () => setName('') })
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-contact-role-name">New Contact Role name</Label>
        <Input
          id="new-contact-role-name"
          required
          className="w-56"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={add.isPending}>
        Add Contact Role
      </Button>
      {add.isError && <p className="w-full text-destructive">Could not add: {errorMessage(add.error)}</p>}
    </form>
  )
}
