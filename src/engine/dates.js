const DAY = 86400000
const utc = iso => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))

export const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(utc(value)) && new Date(utc(value)).toISOString().slice(0, 10) === value
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / DAY)
export const addDays = (iso, days) => new Date(utc(iso) + days * DAY).toISOString().slice(0, 10)

export function localDate(now = new Date()) {
  const two = n => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

// The date that matters next: the next open deadline, or the start of an event without one.
// The final deadline decides whether a listing has closed.
export function timing(item, today) {
  const upcoming = item.deadlines.filter(d => d.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  if (upcoming.length) {
    return { state: 'open', kind: 'deadline', date: upcoming[0].date, label: upcoming[0].label, days: daysBetween(today, upcoming[0].date) }
  }
  if (item.deadlines.length) return { state: 'closed', kind: 'deadline', days: null }
  if (item.startsOn) {
    if (item.startsOn < today) return { state: 'closed', kind: 'start', days: null }
    return { state: 'open', kind: 'start', date: item.startsOn, label: 'Starts', days: daysBetween(today, item.startsOn) }
  }
  return { state: 'open', kind: 'always', days: null }
}
