import { useState } from 'react'
import type { Schemas } from '@/api/client'
import { useForecast, useWorkspaceUsers } from '@/api/queries'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatAmount } from '@/lib/money'

const ALL = 'all'
const NONE = '–'

/** "overdue" -> "Overdue"; "2026-03" -> "March 2026" (UTC, so no time zone shifts the month). */
const periodLabel = (period: string) => {
  if (period === 'overdue') return 'Overdue'
  const [year, month] = period.split('-').map(Number)
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year!, month! - 1, 1)),
  )
}

/** The read-only forecast report, computed by the API; the Owner filter applies to every column. */
export function ForecastPage({ workspace }: { workspace: Schemas['Workspace'] }) {
  const users = useWorkspaceUsers(workspace.id)
  const [ownerFilter, setOwnerFilter] = useState(ALL)
  const forecast = useForecast(ownerFilter === ALL ? undefined : ownerFilter)
  const money = (minor: number | undefined) => (minor === undefined ? NONE : formatAmount(minor, workspace.currency))

  return (
    <section className="flex flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">Forecast</h1>
      <div className="flex flex-wrap gap-2">
        <Select value={ownerFilter} onValueChange={setOwnerFilter}>
          <SelectTrigger aria-label="Filter by Owner" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Owners</SelectItem>
            {users.data?.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {forecast.isError && <p className="text-destructive">Could not load the forecast: {forecast.error.message}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Month</TableHead>
            <TableHead className="text-right">Won</TableHead>
            <TableHead className="text-right">Weighted Forecast</TableHead>
            <TableHead className="text-right">Open Pipeline</TableHead>
            <TableHead className="text-right">Win Rate</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {forecast.data?.map((row) => (
            <TableRow key={row.period}>
              <TableHead scope="row" className="font-medium">
                {periodLabel(row.period)}
              </TableHead>
              <TableCell className="text-right tabular-nums">{money(row.won)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(row.weightedForecast)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(row.openPipeline)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {row.winRate === undefined ? NONE : `${Math.round(row.winRate * 100)}%`}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
