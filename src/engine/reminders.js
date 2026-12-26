import { timing } from './dates.js'

// One reminder per threshold per date. If several have passed, only the closest one is shown.
export function dueReminders(items, state, today) {
  const due = []
  for (const item of items) {
    if (!state.saved[item.id]) continue
    if (['applied', 'declined'].includes(state.outcomes[item.id]?.status)) continue
    const when = timing(item, today)
    if (when.state !== 'open' || when.days == null) continue
    const threshold = [...state.settings.reminderDays].sort((a, b) => a - b).find(d => when.days <= d)
    if (threshold == null) continue
    const key = `${item.id}|${when.date}|${threshold}`
    due.push({ key, item, when, threshold, seen: !!state.remindersSeen[key] })
  }
  return due.sort((a, b) => a.when.days - b.when.days)
}

const escape = text => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const fold = line => {
  const out = []
  let current = '', bytes = 0
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length
    if (bytes + size > 73) { out.push(current); current = ' '; bytes = 1 }
    current += ch; bytes += size
  }
  return [...out, current].join('\r\n')
}

export function calendarFile(item, when, reminderDays, now = new Date()) {
  const compact = when.date.replaceAll('-', '')
  const next = new Date(Date.parse(when.date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10).replaceAll('-', '')
  const title = when.kind === 'start' ? `${item.title} starts` : `Deadline: ${item.title}`
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Discovery//EN', 'BEGIN:VEVENT',
    `UID:${item.id}-${compact}@daily-discovery`,
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
    `DTSTART;VALUE=DATE:${compact}`, `DTEND;VALUE=DATE:${next}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(`${when.label}. Next step: ${item.nextAction}. Confirm the date with the organiser: ${item.url}`)}`,
    `URL:${item.url}`,
    ...reminderDays.flatMap(d => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(title)}`, `TRIGGER:-P${d}D`, 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR']
  return lines.map(fold).join('\r\n') + '\r\n'
}
