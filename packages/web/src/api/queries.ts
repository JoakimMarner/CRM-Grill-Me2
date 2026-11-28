// TanStack Query hooks: every API read in the app goes through one of these.
import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from './client'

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
