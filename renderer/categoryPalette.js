// Each entry: bg = badge background, text = badge text, dot = tab/status dot
export const PALETTE = {
  blue:    { bg: '#0f2744', text: '#93c5fd', dot: '#60a5fa' },
  red:     { bg: '#3b0f0f', text: '#fca5a5', dot: '#f87171' },
  amber:   { bg: '#3b2500', text: '#fcd34d', dot: '#fbbf24' },
  purple:  { bg: '#250f3b', text: '#d8b4fe', dot: '#c084fc' },
  orange:  { bg: '#3b1500', text: '#fdba74', dot: '#fb923c' },
  green:   { bg: '#0a2e16', text: '#86efac', dot: '#4ade80' },
  cyan:    { bg: '#0a2535', text: '#67e8f9', dot: '#22d3ee' },
  pink:    { bg: '#3b0f25', text: '#f9a8d4', dot: '#f472b6' },
  lime:    { bg: '#1a2e05', text: '#bef264', dot: '#a3e635' },
  indigo:  { bg: '#1a1b4b', text: '#a5b4fc', dot: '#818cf8' },
  rose:    { bg: '#3b0f1a', text: '#fda4af', dot: '#fb7185' },
  teal:    { bg: '#042e2e', text: '#5eead4', dot: '#2dd4bf' },
  violet:  { bg: '#2e1065', text: '#ddd6fe', dot: '#c4b5fd' },
  slate:   { bg: '#1e293b', text: '#94a3b8', dot: '#64748b' },
};

export const PALETTE_KEYS = Object.keys(PALETTE);

export function catStyle(categories, categoryId) {
  const cat = categories.find((c) => c.id === categoryId);
  return PALETTE[cat?.color] ?? PALETTE.slate;
}
