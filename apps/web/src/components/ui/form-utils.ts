/** Shared input look, also used by bare <input>s that need custom layout. */
export const inputClass =
  'h-11 w-full rounded-xl border border-line bg-surface-2 px-3.5 text-sm text-fg placeholder:text-subtle transition-colors hover:border-line-strong focus:border-primary-soft focus:outline-none focus:ring-2 focus:ring-primary/30 aria-[invalid=true]:border-highlight/70 disabled:opacity-60';

/** aria props for an input inside <Field>. */
export const fieldAria = (id: string, error?: string) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : `${id}-hint`,
});
