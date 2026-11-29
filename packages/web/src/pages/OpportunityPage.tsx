import { mayDelete } from '@crm/domain/access'
import { ApiError, type Schemas } from '@/api/client'
import { useCompanies, useDeleteOpportunity, useOpportunity, useStages, useWorkspaceUsers } from '@/api/queries'
import { OpportunityContacts } from '@/components/OpportunityContacts'
import { OverdueBadge } from '@/components/Overdue'
import { ClosedDateEditor, StageSelect } from '@/components/StageControl'
import { StageHistoryList } from '@/components/StageHistoryList'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NotesTimeline } from '@/components/NotesTimeline'
import { Button } from '@/components/ui/button'
import { formatAmount } from '@/lib/money'
import { href, navigate } from '@/router'

interface Props {
  id: string
  user: Schemas['User']
  workspace: Schemas['Workspace']
}

export function OpportunityPage({ id, user, workspace }: Props) {
  const opportunity = useOpportunity(id)
  const stages = useStages()
  const users = useWorkspaceUsers(workspace.id)
  const companies = useCompanies()
  const remove = useDeleteOpportunity(id)

  if (opportunity.isPending) return null
  if (opportunity.isError) {
    const notFound = opportunity.error instanceof ApiError && opportunity.error.status === 404
    return <p className="text-destructive">{notFound ? 'This Opportunity does not exist.' : opportunity.error.message}</p>
  }

  const o = opportunity.data
  const stage = stages.data?.find((s) => s.id === o.stageId)
  const company = companies.data?.find((c) => c.id === o.companyId)
  const nameOf = (userId: string) => users.data?.find((u) => u.id === userId)?.name

  const onDelete = () => {
    if (!window.confirm(`Delete ${o.name}? This cannot be undone.`)) return
    remove.mutate(undefined, { onSuccess: () => navigate({ page: 'opportunities' }) })
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">{o.name}</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate({ page: 'editOpportunity', id })}>
            Edit
          </Button>
          {/* The API enforces the same rule; this only hides what would be refused. */}
          {mayDelete(user, o) && (
            <Button variant="destructive" onClick={onDelete} disabled={remove.isPending}>
              Delete
            </Button>
          )}
        </div>
      </div>
      {remove.isError && <p className="text-destructive">Could not delete: {remove.error.message}</p>}
      <dl className="grid max-w-xl grid-cols-[10rem_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Company</dt>
        <dd>
          <a className="hover:underline" href={href({ page: 'company', id: o.companyId })}>
            {company?.name ?? o.companyId}
          </a>
        </dd>
        <dt className="text-muted-foreground">Amount</dt>
        <dd className="tabular-nums">{formatAmount(o.amount, workspace.currency)}</dd>
        <dt className="text-muted-foreground">Expected Close Date</dt>
        <dd className="flex items-center gap-2">
          {o.expectedCloseDate}
          <OverdueBadge opportunity={o} stage={stage} />
        </dd>
        <dt className="text-muted-foreground">
          <label htmlFor="opportunity-stage">Stage</label>
        </dt>
        <dd>{stages.data && <StageSelect opportunity={o} stages={stages.data} />}</dd>
        {o.closedDate !== undefined && (
          <>
            <dt className="text-muted-foreground">
              <label htmlFor="opportunity-closed-date">Closed Date</label>
            </dt>
            <dd>
              <ClosedDateEditor key={`${o.stageId} ${o.closedDate}`} opportunity={o} />
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Owner</dt>
        <dd>{nameOf(o.ownerId)}</dd>
      </dl>
      {nameOf(o.createdBy) && <p className="text-sm text-muted-foreground">Created by {nameOf(o.createdBy)}</p>}
      <OpportunityContacts opportunity={o} />
      <Tabs defaultValue="history" className="max-w-xl">
        <TabsList>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="history">
          <StageHistoryList opportunityId={id} users={users.data} />
        </TabsContent>
      </Tabs>
      <NotesTimeline parentType="opportunity" parentId={id} workspaceId={workspace.id} />
    </section>
  )
}
