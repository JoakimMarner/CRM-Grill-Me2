import { useState } from 'react'
import type { Schemas } from '@/api/client'
import { useChangeStage } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface Props {
  opportunity: Schemas['Opportunity']
  stages: ReadonlyArray<Schemas['Stage']>
}

/** Changes an Opportunity's Stage right away; the API sets or clears the Closed Date. */
export function StageSelect({ opportunity, stages }: Props) {
  const change = useChangeStage(opportunity.id)
  const stage = stages.find((s) => s.id === opportunity.stageId)
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Select
          value={opportunity.stageId}
          onValueChange={(stageId) => change.mutate({ stageId })}
          disabled={change.isPending}
        >
          <SelectTrigger id="opportunity-stage" aria-label="Stage" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {stages.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {stage && <span className="text-muted-foreground">{stage.winProbability}%</span>}
      </div>
      {change.isError && <p className="text-destructive">Could not change Stage: {change.error.message}</p>}
    </div>
  )
}

/** Edits the Closed Date of an Opportunity in a Closed Stage. */
export function ClosedDateEditor({ opportunity }: { opportunity: Schemas['Opportunity'] }) {
  const change = useChangeStage(opportunity.id)
  const [closedDate, setClosedDate] = useState(opportunity.closedDate ?? '')
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        change.mutate({ stageId: opportunity.stageId, closedDate })
      }}
    >
      <div className="flex items-center gap-2">
        <Input
          id="opportunity-closed-date"
          aria-label="Closed Date"
          type="date"
          required
          className="w-48"
          value={closedDate}
          onChange={(e) => setClosedDate(e.target.value)}
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          aria-label="Save Closed Date"
          disabled={change.isPending || closedDate === opportunity.closedDate}
        >
          Save
        </Button>
      </div>
      {change.isError && <p className="text-destructive">Could not save: {change.error.message}</p>}
    </form>
  )
}
