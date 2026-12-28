import { type FormEvent, useId, useState } from 'react'
import { type NoteParentType, useAddNote, useNotes, useWorkspaceUsers } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

/** `YYYY-MM-DD HH:mm` in the browser's time zone. */
const formatCreated = (iso: string) => {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

interface Props {
  parentType: NoteParentType
  parentId: string
  workspaceId: string
}

/**
 * A record's Notes, newest first, with a form to add one. Notes are permanent,
 * so there are no edit or delete controls.
 */
export function NotesTimeline({ parentType, parentId, workspaceId }: Props) {
  const notes = useNotes(parentType, parentId)
  const users = useWorkspaceUsers(workspaceId)
  const add = useAddNote(parentType, parentId)
  const [text, setText] = useState('')
  const headingId = useId()
  const fieldId = useId()

  const authorName = (userId: string) => users.data?.find((u) => u.id === userId)?.name ?? userId

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim() === '') return
    add.mutate({ text }, { onSuccess: () => setText('') })
  }

  return (
    <section aria-labelledby={headingId} className="flex max-w-xl flex-col gap-2">
      <h2 id={headingId} className="font-heading text-lg font-semibold">
        Notes
      </h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <Label htmlFor={fieldId}>New Note</Label>
        <textarea
          id={fieldId}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
        <div className="flex items-center gap-2">
          <Button type="submit" size="sm" disabled={add.isPending || text.trim() === ''}>
            Add Note
          </Button>
          {add.isError && <p className="text-sm text-destructive">Could not add the Note: {add.error.message}</p>}
        </div>
      </form>
      {notes.isError && <p className="text-destructive">Could not load Notes: {notes.error.message}</p>}
      {notes.isSuccess && notes.data.length === 0 && <p className="text-sm text-muted-foreground">No Notes yet.</p>}
      <ol className="flex flex-col gap-3">
        {notes.data?.map((note) => (
          <li key={note.id} className="rounded-lg border px-3 py-2 text-sm">
            <p className="whitespace-pre-wrap">{note.text}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {authorName(note.authorId)} · <time dateTime={note.createdAt}>{formatCreated(note.createdAt)}</time>
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
