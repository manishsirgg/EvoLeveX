// Small decorative line icons; labels are supplied by surrounding links.
const paths: Record<string, string> = {
  newsletter: 'M3 5h18v14H3z M3 6l9 7 9-7',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M16 16l5 5',
  home: 'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  account: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a8 8 0 0 1 16 0v2',
  daily: 'M4 4h16v16H4z M8 8h8 M8 12h8 M8 16h5',
  tv: 'M3 5h18v14H3z M10 9l5 3-5 3z',
  circle: 'M7 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M17 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M2 20v-2a5 5 0 0 1 10 0v2 M12 20v-2a5 5 0 0 1 10 0v2',
  vault: 'M3 5c4-1 6-1 9 2 3-3 5-3 9-2v15c-4-1-6-1-9 1-3-2-5-2-9-1z M12 7v14',
  store: 'M4 8h16l1 13H3z M8 8V6a4 4 0 0 1 8 0v2',
  psychology: 'M9 20v-4c-4-1-6-5-4-9 2-5 11-6 14 0 1 2 1 4 0 6l2 3h-4v4z M9 7l3 3-2 3 4 2',
  'dating-relationships': 'M12 20 4 12C-1 6 7 1 12 7c5-6 13-1 8 5z',
  'discipline-focus': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 11v2',
  'body-performance': 'M3 8v8 M6 6v12 M9 12h6 M18 6v12 M21 8v8',
  'style-grooming': 'M8 3l4 3 4-3 6 4-3 5-3-2v11H8V10l-3 2-3-5z',
  'social-dynamics': 'M3 4h18v12H9l-6 5z M7 9h10 M7 12h6',
  'wealth-finance': 'M3 21V3 M3 21h18 M7 17l5-6 4 3 5-8 M16 6h5v5',
  'life-strategy': 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M16 8l-2 6-6 2 2-6z',
}
export function HomeIcon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths['life-strategy']} /></svg>
}
