import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { useMemo, useState } from 'react'
import type { Schemas } from '@/api/client'
import { useCompanies, useMoveOpportunity, useOpportunities, useStages, useWorkspaceUsers } from '@/api/queries'
import { OverdueBadge } from '@/components/Overdue'
import { ALL_OWNERS, OwnerFilter } from '@/components/OwnerFilter'
import { formatAmount } from '@/lib/money'
import { href } from '@/router'

type Opportunity = Schemas['Opportunity']

/** Names shown on a card, looked up once for the whole board. */
interface Lookups {
  currency: string
  companyName: Map<string, string>
  ownerName: Map<string, string>
}

/** The Pipeline as columns (in Stage order, so Closed Stages come last); drag a card to change its Stage. */
export function BoardPage({ workspace }: { workspace: Schemas['Workspace'] }) {
  const opportunities = useOpportunities()
  const stages = useStages()
  const companies = useCompanies()
  const users = useWorkspaceUsers(workspace.id)
  const move = useMoveOpportunity()
  const [ownerFilter, setOwnerFilter] = useState(ALL_OWNERS)
  const [dragged, setDragged] = useState<Opportunity | null>(null)
  const [moveError, setMoveError] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), // clicks on card links still work
    useSensor(KeyboardSensor),
  )

  const lookups: Lookups = useMemo(
    () => ({
      currency: workspace.currency,
      companyName: new Map(companies.data?.map((c) => [c.id, c.name])),
      ownerName: new Map(users.data?.map((u) => [u.id, u.name])),
    }),
    [workspace.currency, companies.data, users.data],
  )
  const shown = (opportunities.data ?? []).filter((o) => ownerFilter === ALL_OWNERS || o.ownerId === ownerFilter)

  const onDragStart = ({ active }: DragStartEvent) => {
    setDragged(shown.find((o) => o.id === active.id) ?? null)
    setMoveError(null)
  }
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setDragged(null)
    const opportunity = shown.find((o) => o.id === active.id)
    if (!over || !opportunity || opportunity.stageId === over.id) return
    move.mutate(
      { id: opportunity.id, stageId: String(over.id) },
      { onError: (e) => setMoveError(`Could not move ${opportunity.name}: ${e.message}`) },
    )
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">Board</h1>
      <OwnerFilter users={users.data} value={ownerFilter} onChange={setOwnerFilter} />
      {moveError && (
        <p role="alert" className="text-destructive">
          {moveError}
        </p>
      )}
      {(opportunities.isError || stages.isError) && <p className="text-destructive">Could not load the board.</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setDragged(null)}
      >
        <div className="flex gap-3 overflow-x-auto pb-2">
          {stages.data?.map((stage) => (
            <Column
              key={stage.id}
              stage={stage}
              opportunities={shown.filter((o) => o.stageId === stage.id)}
              lookups={lookups}
            />
          ))}
        </div>
        <DragOverlay>
          {dragged && (
            <CardBody
              opportunity={dragged}
              stage={stages.data?.find((s) => s.id === dragged.stageId)}
              lookups={lookups}
            />
          )}
        </DragOverlay>
      </DndContext>
    </section>
  )
}

function Column({
  stage,
  opportunities,
  lookups,
}: {
  stage: Schemas['Stage']
  opportunities: Opportunity[]
  lookups: Lookups
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id })
  const headingId = `board-column-${stage.id}`
  const total = opportunities.reduce((sum, o) => sum + o.amount, 0)
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={`flex min-w-32 flex-1 flex-col gap-2 rounded-lg bg-muted/50 p-2 ${isOver ? 'ring-2 ring-primary' : ''}`}
    >
      <header className="px-1">
        <h2 id={headingId} className="font-medium">
          {stage.name}
        </h2>
        <p className="text-xs text-muted-foreground">
          <span data-testid="column-count">{opportunities.length}</span> ·{' '}
          <span data-testid="column-total">{formatAmount(total, lookups.currency)}</span>
        </p>
      </header>
      <ul className="flex min-h-24 flex-col gap-2">
        {opportunities.map((o) => (
          <DraggableCard key={o.id} opportunity={o} stage={stage} lookups={lookups} />
        ))}
      </ul>
    </section>
  )
}

function DraggableCard({ opportunity, stage, lookups }: CardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: opportunity.id })
  return (
    <li>
      <div ref={setNodeRef} {...attributes} {...listeners} className={isDragging ? 'opacity-40' : ''}>
        <CardBody opportunity={opportunity} stage={stage} lookups={lookups} />
      </div>
    </li>
  )
}

interface CardProps {
  opportunity: Opportunity
  /** The card's Stage, for the Overdue mark. */
  stage: Schemas['Stage'] | undefined
  lookups: Lookups
}

function CardBody({ opportunity: o, stage, lookups }: CardProps) {
  return (
    <div className="flex cursor-grab flex-col gap-1 break-words rounded-md bg-card p-2 text-sm shadow-sm ring-1 ring-foreground/10">
      <a className="font-medium hover:underline" href={href({ page: 'opportunity', id: o.id })}>
        {o.name}
      </a>
      <span className="text-muted-foreground">{lookups.companyName.get(o.companyId)}</span>
      <span className="tabular-nums">{formatAmount(o.amount, lookups.currency)}</span>
      <span className="text-muted-foreground">{lookups.ownerName.get(o.ownerId)}</span>
      <span className="flex items-center gap-2 text-muted-foreground">
        {o.expectedCloseDate}
        <OverdueBadge opportunity={o} stage={stage} />
      </span>
    </div>
  )
}
