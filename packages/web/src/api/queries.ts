// TanStack Query hooks: every API read in the app goes through one of these.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type Schemas, unwrap } from './client'

/** All seeded Users with their Workspace (login dropdown; no acting User needed). */
export const useUsers = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: async () => unwrap(await api.GET('/api/users')),
  })

/** The signed-in User and their Workspace. */
export const useMe = (userId: string) =>
  useQuery({
    queryKey: ['me', userId],
    queryFn: async () => unwrap(await api.GET('/api/me')),
    retry: false,
  })

/** The Companies of the signed-in User's Workspace. */
export const useCompanies = () =>
  useQuery({
    queryKey: ['companies'],
    queryFn: async () => unwrap(await api.GET('/api/companies')),
  })

export const useCompany = (id: string) =>
  useQuery({
    queryKey: ['companies', id],
    queryFn: async () => unwrap(await api.GET('/api/companies/{id}', { params: { path: { id } } })),
    retry: false,
  })

export const useCreateCompany = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['CompanyInput']) => unwrap(await api.POST('/api/companies', { body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  })
}

export const useUpdateCompany = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['CompanyInput']) =>
      unwrap(await api.PUT('/api/companies/{id}', { params: { path: { id } }, body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['companies'] }),
  })
}

/** The Workspace's Pipeline, in order. */
export const useStages = () =>
  useQuery({
    queryKey: ['stages'],
    queryFn: async () => unwrap(await api.GET('/api/stages')),
  })

/** The Users of one Workspace (for choosing an Owner), from the public User list. */
export const useWorkspaceUsers = (workspaceId: string) => {
  const users = useUsers()
  return { ...users, data: users.data?.filter((u) => u.workspace.id === workspaceId).map((u) => u.user) }
}

export const useOpportunities = () =>
  useQuery({
    queryKey: ['opportunities'],
    queryFn: async () => unwrap(await api.GET('/api/opportunities')),
  })

export const useOpportunity = (id: string) =>
  useQuery({
    queryKey: ['opportunities', id],
    queryFn: async () => unwrap(await api.GET('/api/opportunities/{id}', { params: { path: { id } } })),
    retry: false,
  })

export const useCreateOpportunity = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['NewOpportunity']) =>
      unwrap(await api.POST('/api/opportunities', { body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
  })
}

export const useUpdateOpportunity = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['OpportunityInput']) =>
      unwrap(await api.PUT('/api/opportunities/{id}', { params: { path: { id } }, body: input })),
    onSuccess: () => {
      // A Company change unlinks Contacts of the old Company.
      queryClient.invalidateQueries({ queryKey: ['opportunityContacts'] })
      return queryClient.invalidateQueries({ queryKey: ['opportunities'] })
    },
  })
}

export const useDeleteOpportunity = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => unwrap(await api.DELETE('/api/opportunities/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['opportunities', id] })
      return queryClient.invalidateQueries({ queryKey: ['opportunities'] })
    },
  })
}

export const useDeleteCompany = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => unwrap(await api.DELETE('/api/companies/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['companies', id] })
      return queryClient.invalidateQueries({ queryKey: ['companies'] })
    },
  })
}

// Contact queries all live under ['contacts'], so one invalidation refreshes
// the list, each Contact and every Company's Contact list.

/** The Contacts of the signed-in User's Workspace. */
export const useContacts = () =>
  useQuery({
    queryKey: ['contacts'],
    queryFn: async () => unwrap(await api.GET('/api/contacts')),
  })

/** The Contacts who work at one Company. */
export const useCompanyContacts = (companyId: string) =>
  useQuery({
    queryKey: ['contacts', 'byCompany', companyId],
    queryFn: async () =>
      unwrap(await api.GET('/api/companies/{id}/contacts', { params: { path: { id: companyId } } })),
  })

export const useContact = (id: string) =>
  useQuery({
    queryKey: ['contacts', id],
    queryFn: async () => unwrap(await api.GET('/api/contacts/{id}', { params: { path: { id } } })),
    retry: false,
  })

export const useCreateContact = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['ContactInput']) => unwrap(await api.POST('/api/contacts', { body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contacts'] }),
  })
}

export const useUpdateContact = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['ContactInput']) =>
      unwrap(await api.PUT('/api/contacts/{id}', { params: { path: { id } }, body: input })),
    onSuccess: () => {
      // Moving a Contact unlinks it from the old Company's Opportunities.
      queryClient.invalidateQueries({ queryKey: ['opportunityContacts'] })
      return queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })
}

export const useDeleteContact = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => unwrap(await api.DELETE('/api/contacts/{id}', { params: { path: { id } } })),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['contacts', id] })
      return queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })
}

/** The Workspace's Contact Role list (Stakeholder first). */
export const useContactRoles = () =>
  useQuery({
    queryKey: ['contactRoles'],
    queryFn: async () => unwrap(await api.GET('/api/contact-roles')),
  })

// Contact Role configuration (Admin). Links keep their Contact Role ids, so only the
// Contact Role list needs refreshing.
const useContactRolesMutation = <A,>(mutationFn: (arg: A) => Promise<unknown>) => {
  const queryClient = useQueryClient()
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contactRoles'] }) })
}

export const useAddContactRole = () =>
  useContactRolesMutation(async (name: string) => unwrap(await api.POST('/api/contact-roles', { body: { name } })))

export const useRenameContactRole = () =>
  useContactRolesMutation(async ({ id, name }: { id: string; name: string }) =>
    unwrap(await api.PUT('/api/contact-roles/{id}', { params: { path: { id } }, body: { name } })),
  )

export const useSetContactRoleActive = () =>
  useContactRolesMutation(async ({ id, active }: { id: string; active: boolean }) =>
    unwrap(await api.PUT('/api/contact-roles/{id}/active', { params: { path: { id } }, body: { active } })),
  )

// Contact link queries all live under ['opportunityContacts'], so one
// invalidation refreshes both an Opportunity's and a Contact's links.

/** The Contacts linked to one Opportunity, with their Contact Roles. */
export const useOpportunityContacts = (opportunityId: string) =>
  useQuery({
    queryKey: ['opportunityContacts', 'byOpportunity', opportunityId],
    queryFn: async () =>
      unwrap(await api.GET('/api/opportunities/{id}/contacts', { params: { path: { id: opportunityId } } })),
  })

/** The Opportunities one Contact is linked to, with their Contact Role in each. */
export const useContactOpportunities = (contactId: string) =>
  useQuery({
    queryKey: ['opportunityContacts', 'byContact', contactId],
    queryFn: async () =>
      unwrap(await api.GET('/api/contacts/{id}/opportunities', { params: { path: { id: contactId } } })),
  })

export const useLinkContact = (opportunityId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['LinkContact']) =>
      unwrap(
        await api.POST('/api/opportunities/{id}/contacts', { params: { path: { id: opportunityId } }, body: input }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['opportunityContacts'] }),
  })
}

export const useSetContactRole = (opportunityId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ contactId, contactRoleId }: { contactId: string; contactRoleId: string }) =>
      unwrap(
        await api.PUT('/api/opportunities/{id}/contacts/{contactId}', {
          params: { path: { id: opportunityId, contactId } },
          body: { contactRoleId },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['opportunityContacts'] }),
  })
}

export const useUnlinkContact = (opportunityId: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (contactId: string) =>
      unwrap(
        await api.DELETE('/api/opportunities/{id}/contacts/{contactId}', {
          params: { path: { id: opportunityId, contactId } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['opportunityContacts'] }),
  })
}

// Stage changes and Stage History (ticket 05). History queries live under
// ['stageHistory'], so a Stage change refreshes them with the Opportunities.

/** Moves an Opportunity to a Stage, or edits its Closed Date while it stays in a Closed Stage. */
export const useChangeStage = (id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (change: Schemas['StageChange']) =>
      unwrap(await api.PUT('/api/opportunities/{id}/stage', { params: { path: { id } }, body: change })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
        queryClient.invalidateQueries({ queryKey: ['stageHistory'] }),
      ]),
  })
}

/** One Opportunity's Stage History, newest first. */
export const useStageHistory = (opportunityId: string) =>
  useQuery({
    queryKey: ['stageHistory', opportunityId],
    queryFn: async () =>
      unwrap(await api.GET('/api/opportunities/{id}/history', { params: { path: { id: opportunityId } } })),
  })

/**
 * Moves an Opportunity to another Stage from the board. The list cache changes
 * at once; on failure it is restored (the card snaps back). Either way the
 * Opportunities and Stage History are refetched.
 */
export const useMoveOpportunity = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, stageId }: { id: string; stageId: string }) =>
      unwrap(await api.PUT('/api/opportunities/{id}/stage', { params: { path: { id } }, body: { stageId } })),
    onMutate: async ({ id, stageId }) => {
      await queryClient.cancelQueries({ queryKey: ['opportunities'] })
      const before = queryClient.getQueryData<Schemas['Opportunity'][]>(['opportunities'])
      queryClient.setQueryData<Schemas['Opportunity'][]>(['opportunities'], (list) =>
        list?.map((o) => (o.id === id ? { ...o, stageId } : o)),
      )
      return { before }
    },
    onError: (_error, _move, context) => queryClient.setQueryData(['opportunities'], context?.before),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
        queryClient.invalidateQueries({ queryKey: ['stageHistory'] }),
      ]),
  })
}
// Note queries all live under ['notes', parentType, parentId]. Notes are
// create-only, so there is no update or delete hook.

export type NoteParentType = Schemas['Note']['parentType']

const listNotes = async (parentType: NoteParentType, id: string) => {
  const params = { params: { path: { id } } }
  switch (parentType) {
    case 'company':
      return unwrap(await api.GET('/api/companies/{id}/notes', params))
    case 'contact':
      return unwrap(await api.GET('/api/contacts/{id}/notes', params))
    case 'opportunity':
      return unwrap(await api.GET('/api/opportunities/{id}/notes', params))
  }
}

const createNote = async (parentType: NoteParentType, id: string, body: Schemas['NoteInput']) => {
  const params = { params: { path: { id } }, body }
  switch (parentType) {
    case 'company':
      return unwrap(await api.POST('/api/companies/{id}/notes', params))
    case 'contact':
      return unwrap(await api.POST('/api/contacts/{id}/notes', params))
    case 'opportunity':
      return unwrap(await api.POST('/api/opportunities/{id}/notes', params))
  }
}

/** The Notes on one Company, Contact or Opportunity, newest first. */
export const useNotes = (parentType: NoteParentType, id: string) =>
  useQuery({
    queryKey: ['notes', parentType, id],
    queryFn: () => listNotes(parentType, id),
  })

export const useAddNote = (parentType: NoteParentType, id: string) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Schemas['NoteInput']) => createNote(parentType, id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notes', parentType, id] }),
  })
}

/** The forecast rows (Overdue, then six months), optionally for one Owner. Refetched whenever the page mounts. */
export const useForecast = (ownerId: string | undefined) =>
  useQuery({
    queryKey: ['forecast', ownerId ?? 'all'],
    queryFn: async () =>
      unwrap(await api.GET('/api/forecast', { params: { query: ownerId === undefined ? {} : { ownerId } } })),
  })

// Admin settings (ticket 09). Workspace changes refresh ['me'] (header and
// currency); Pipeline changes refresh Stages, and removals also the
// Opportunities and Stage History they moved.

export const useUpdateWorkspace = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: Schemas['WorkspaceInput']) => unwrap(await api.PUT('/api/workspace', { body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

const useStagesMutation = <A,>(mutationFn: (arg: A) => Promise<unknown>, alsoMovesOpportunities = false) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['stages'] }),
        ...(alsoMovesOpportunities
          ? [
              queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
              queryClient.invalidateQueries({ queryKey: ['stageHistory'] }),
            ]
          : []),
      ]),
  })
}

export const useAddStage = () =>
  useStagesMutation(async (input: Schemas['StageInput']) => unwrap(await api.POST('/api/stages', { body: input })))

export const useUpdateStage = () =>
  useStagesMutation(async ({ id, input }: { id: string; input: Schemas['StageInput'] }) =>
    unwrap(await api.PUT('/api/stages/{id}', { params: { path: { id } }, body: input })),
  )

export const useReorderStages = () =>
  useStagesMutation(async (openStageIds: string[]) =>
    unwrap(await api.PUT('/api/stages/order', { body: { openStageIds } })),
  )

export const useRemoveStage = () =>
  useStagesMutation(
    async ({ id, targetStageId }: { id: string; targetStageId?: string }) =>
      unwrap(
        await api.DELETE('/api/stages/{id}', {
          params: { path: { id }, query: targetStageId === undefined ? {} : { targetStageId } },
        }),
      ),
    true,
  )
