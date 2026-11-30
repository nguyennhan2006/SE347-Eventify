import type { DataEnvelope, LoginRequest, RegisterRequest, UserDto } from '@eventify/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, isApiError } from '@/lib/api';

export const meKey = ['me'] as const;

/** The signed-in user, or null for guests (401 is an answer here, not an error). */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async () => {
      try {
        return (await api<DataEnvelope<UserDto>>('/auth/me')).data;
      } catch (error) {
        if (isApiError(error) && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      api<DataEnvelope<UserDto>>('/auth/login', { method: 'POST', body }).then((r) => r.data),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RegisterRequest) =>
      api<DataEnvelope<UserDto>>('/auth/register', { method: 'POST', body }).then((r) => r.data),
    onSuccess: (user) => qc.setQueryData(meKey, user),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      // Drop everything user-specific (tickets, bookings, orders, heldByMe flags).
      qc.clear();
      qc.setQueryData(meKey, null);
    },
  });
}
