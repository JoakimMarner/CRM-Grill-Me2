import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Schemas } from '@/api/client'
import { useCompanies, useOpportunities, useStages, useWorkspaceUsers } from '@/api/queries'
import { OverdueBadge } from '@/components/Overdue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatAmount } from '@/lib/money'
import { href } from '@/router'

type SortKey = 'amount' | 'expectedCloseDate' | 'owner' | 'stage'
const ALL = 'all'

/** Search, filters and sort happen in the browser (no server-side search in the MVP). */
export function OpportunitiesPage({ workspace }: { workspace: Schemas['Workspace'] }) {
  const opportunities = useOpportunities()
  const stages = useStages()
  const companies = useCompanies()
  const users = useWorkspaceUsers(workspace.id)
  const [search, setSearch] = useState('')
  const [ownerFilter, setOwnerFilter] = useState(ALL)
  const [stageFilter, setStageFilter] = useState(ALL)
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'expectedCloseDate', descending: false })

  const stageById = useMemo(() => new Map(stages.data?.map((s) => [s.id, s])), [stages.data])
  const ownerName = useMemo(() => new Map(users.data?.map((u) => [u.id, u.name])), [users.data])
  const companyName = useMemo(() => new Map(companies.data?.map((c) => [c.id, c.name])), [companies.data])

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const matching = (opportunities.data ?? []).filter(
      (o) =>
        o.name.toLowerCase().includes(needle) &&
        (ownerFilter === ALL || o.ownerId === ownerFilter) &&
        (stageFilter === ALL || o.stageId === stageFilter),
    )
    const sortValue = (o: Schemas['Opportunity']): number | string => {
      switch (sort.key) {
        case 'amount':
          return o.amount
        case 'expectedCloseDate':
          return o.expectedCloseDate
        case 'owner':
          return ownerName.get(o.ownerId) ?? ''
        case 'stage':
          return stageById.get(o.stageId)?.position ?? 0
      }
    }
    const compare = (a: Schemas['Opportunity'], b: Schemas['Opportunity']) => {
      const x = sortValue(a)
      const y = sortValue(b)
      return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
    }
    return [...matching].sort((a, b) => compare(a, b) * (sort.descending ? -1 : 1))
  }, [opportunities.data, search, ownerFilter, stageFilter, sort, ownerName, stageById])

  const toggleSort = (key: SortKey) =>
    setSort((current) => ({ key, descending: current.key === key ? !current.descending : false }))

  const sortHeader = (key: SortKey, label: string, className?: string) => (
    <TableHead
      className={className}
      aria-sort={sort.key === key ? (sort.descending ? 'descending' : 'ascending') : 'none'}
    >
      <Button variant="ghost" size="sm" className="-ml-2" onClick={() => toggleSort(key)}>
        {label}
        {sort.key === key && (sort.descending ? <ArrowDown /> : <ArrowUp />)}
      </Button>
    </TableHead>
  )

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">Opportunities</h1>
        <Button asChild>
          <a href={href({ page: 'newOpportunity' })}>New Opportunity</a>
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          aria-label="Search Opportunities"
          placeholder="Search by name"
          className="max-w-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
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
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger aria-label="Filter by Stage" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Stages</SelectItem>
            {stages.data?.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {opportunities.isError && (
        <p className="text-destructive">Could not load Opportunities: {opportunities.error.message}</p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Company</TableHead>
            {sortHeader('amount', 'Amount', 'text-right')}
            {sortHeader('expectedCloseDate', 'Expected Close Date')}
            {sortHeader('owner', 'Owner')}
            {sortHeader('stage', 'Stage')}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((o) => (
            <TableRow key={o.id}>
              <TableCell>
                <a className="font-medium hover:underline" href={href({ page: 'opportunity', id: o.id })}>
                  {o.name}
                </a>
              </TableCell>
              <TableCell>{companyName.get(o.companyId)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatAmount(o.amount, workspace.currency)}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  {o.expectedCloseDate}
                  <OverdueBadge opportunity={o} stage={stageById.get(o.stageId)} />
                </span>
              </TableCell>
              <TableCell>{ownerName.get(o.ownerId)}</TableCell>
              <TableCell>{stageById.get(o.stageId)?.name}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {opportunities.isSuccess && shown.length === 0 && (
        <p className="text-muted-foreground">No Opportunities match.</p>
      )}
    </section>
  )
}
