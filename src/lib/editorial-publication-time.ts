// datetime-local values represent the editor's wall-clock time, not server UTC.
export function localPublicationTimeToIso(value: string): string {
  if (!value) return ''
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  // Reject normalized impossible dates, including skipped local DST times.
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  return local === value ? date.toISOString() : ''
}

export function isExplicitPublicationTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value
}
