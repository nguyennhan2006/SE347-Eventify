import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Seats picked but not yet held, per session. Kept in sessionStorage so the pick
 * survives the login redirect and a page reload, but not a new browser session.
 */
interface SeatDraftState {
  drafts: Record<string, string[]>;
  setDraft: (sessionId: string, seatIds: string[]) => void;
  clearDraft: (sessionId: string) => void;
}

export const useSeatDraft = create<SeatDraftState>()(
  persist(
    (set) => ({
      drafts: {},
      setDraft: (sessionId, seatIds) =>
        set((s) => ({ drafts: { ...s.drafts, [sessionId]: seatIds } })),
      clearDraft: (sessionId) =>
        set((s) => {
          const { [sessionId]: _removed, ...rest } = s.drafts;
          return { drafts: rest };
        }),
    }),
    { name: 'eventify-seat-draft', storage: createJSONStorage(() => sessionStorage) },
  ),
);

const EMPTY: string[] = [];

/** Stable empty array so selectors do not trigger re-renders. */
export const useDraftFor = (sessionId: string): string[] =>
  useSeatDraft((s) => s.drafts[sessionId] ?? EMPTY);
