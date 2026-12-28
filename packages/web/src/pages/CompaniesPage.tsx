import { ArrowDown, ArrowUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Schemas } from '@/api/client'
import { useCompanies } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { href } from '@/router'

type SortKey = 'name' | 'industry' | 'city' | 'country'
const COLUMNS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'industry', label: 'Industry' },
  { key: 'city', label: 'City' },
  { key: 'country', label: 'Country' },
]

/** Search and sort happen in the browser (no server-side search in the MVP). */
export function CompaniesPage() {
  const companies = useCompanies()
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; descending: boolean }>({ key: 'name', descending: false })

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const matching = (companies.data ?? []).filter((c) => c.name.toLowerCase().includes(needle))
    return [...matching].sort((a, b) => compare(a, b, sort.key) * (sort.descending ? -1 : 1))
  }, [companies.data, search, sort])

  const toggleSort = (key: SortKey) =>
    setSort((current) => ({ key, descending: current.key === key ? !current.descending : false }))

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold">Companies</h1>
        <Button asChild>
          <a href={href({ page: 'newCompany' })}>New Company</a>
        </Button>
      </div>
      <Input
        aria-label="Search Companies"
        placeholder="Search by name"
        className="max-w-sm"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {companies.isError && <p className="text-destructive">Could not load Companies: {companies.error.message}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            {COLUMNS.map(({ key, label }) => (
              <TableHead key={key} aria-sort={sort.key === key ? (sort.descending ? 'descending' : 'ascending') : 'none'}>
                <Button variant="ghost" size="sm" className="-ml-2" onClick={() => toggleSort(key)}>
                  {label}
                  {sort.key === key && (sort.descending ? <ArrowDown /> : <ArrowUp />)}
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((company) => (
            <TableRow key={company.id}>
              <TableCell>
                <a className="font-medium hover:underline" href={href({ page: 'company', id: company.id })}>
                  {company.name}
                </a>
              </TableCell>
              <TableCell>{company.industry}</TableCell>
              <TableCell>{company.city}</TableCell>
              <TableCell>{company.country}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {companies.isSuccess && shown.length === 0 && (
        <p className="text-muted-foreground">{search ? 'No Companies match your search.' : 'No Companies yet.'}</p>
      )}
    </section>
  )
}

const compare = (a: Schemas['Company'], b: Schemas['Company'], key: SortKey) =>
  (a[key] ?? '').localeCompare(b[key] ?? '', undefined, { sensitivity: 'base' })
