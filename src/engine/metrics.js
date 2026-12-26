import { localDate, daysBetween } from './dates.js'

const ratio = (top, bottom) => ({ top, bottom, value: bottom ? top / bottom : null })
const ids = (events, name) => new Set(events.filter(e => e.name === name).map(e => e.props.id))
const within = (a, b) => [...a].filter(x => b.has(x)).length

// Numbers for one person on one device. Opening a link is counted separately from applying.
export function personalMetrics(events, state) {
  const opened = ids(events, 'link_opened')
  const saved = ids(events, 'opportunity_saved')
  const shown = new Set(events.filter(e => e.name === 'shortlist_built').flatMap(e => e.props.ids))
  const answers = Object.values(state.outcomes)
  const started = new Set(answers.filter(o => ['started', 'applied'].includes(o.status)).map(o => o.id))
  const applied = new Set(answers.filter(o => o.status === 'applied').map(o => o.id))
  const flagged = new Set(Object.keys(state.reports))
  const ratings = events.filter(e => e.name === 'relevance_rated')
  const latest = Object.values(Object.fromEntries(ratings.map(r => [r.props.date, r.props.score])))
  const reminders = events.filter(e => e.name === 'reminder_shown')
  const acted = reminders.filter(r => events.some(e =>
    ['link_opened', 'outcome_reported'].includes(e.name) && e.props.id === r.props.id && e.at > r.at &&
    Date.parse(e.at) - Date.parse(r.at) <= 7 * 86400000))
  const daysActive = new Set(events.map(e => localDate(new Date(e.at)))).size
  return {
    daysActive,
    openRate: ratio(within(opened, shown), shown.size),
    savedToApplied: ratio(within(applied, saved), saved.size),
    startRate: ratio(within(started, opened), opened.size),
    completion: ratio(within(applied, opened), opened.size),
    ineligible: ratio(within(flagged, shown), shown.size),
    relevance: { value: latest.length ? latest.reduce((a, b) => a + b, 0) / latest.length : null, count: latest.length },
    reminderAction: ratio(acted.length, reminders.length)
  }
}

// Cohort measures for a multi-user release. The local app has one user, so it does not display these.
export function retention(usersEvents, day, today) {
  let eligible = 0, returned = 0
  for (const events of usersEvents) {
    const dates = [...new Set(events.map(e => localDate(new Date(e.at))))].sort()
    if (!dates.length || daysBetween(dates[0], today) < day) continue
    eligible++
    if (dates.some(d => daysBetween(dates[0], d) === day)) returned++
  }
  return ratio(returned, eligible)
}
export function weeklyOpenRate(usersEvents, today) {
  const recent = usersEvents.map(events => events.filter(e => {
    const age = daysBetween(localDate(new Date(e.at)), today)
    return age >= 0 && age < 7
  })).filter(events => events.length)
  return ratio(recent.filter(events => events.some(e => e.name === 'link_opened')).length, recent.length)
}
