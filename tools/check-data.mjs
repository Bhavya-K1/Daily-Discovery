// Checks data/opportunities.json. Exits with an error if a listing is unusable.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { GOALS, INTERESTS, CATEGORIES, EDUCATION } from '../src/engine/options.js'
import { isDate, localDate, timing, daysBetween } from '../src/engine/dates.js'

export function checkData(data) {
  const errors = [], seen = new Set()
  for (const item of data.opportunities) {
    const bad = message => errors.push(`${item.id || '(no id)'}: ${message}`)
    if (!/^[a-z0-9-]+$/.test(item.id || '')) bad('id must use lowercase letters, numbers and hyphens')
    if (seen.has(item.id)) bad('id is used twice')
    seen.add(item.id)
    for (const key of ['title', 'organisation', 'summary', 'nextAction']) if (!item[key]) bad(`${key} is missing`)
    for (const url of [item.url, item.source?.url]) if (!/^https:\/\//.test(url || '')) bad('links must start with https://')
    if (!CATEGORIES[item.category]) bad(`unknown category ${item.category}`)
    for (const g of item.goals) if (!GOALS[g]) bad(`unknown goal ${g}`)
    for (const i of item.interests) if (!INTERESTS[i]) bad(`unknown interest ${i}`)
    if (!item.goals.length || !item.interests.length) bad('needs at least one goal and one interest')
    for (const d of [item.opensOn, item.startsOn, item.endsOn, ...item.deadlines.map(x => x.date)]) if (d != null && !isDate(d)) bad(`bad date ${d}`)
    if (!isDate(item.source?.checkedOn)) bad('source.checkedOn is missing')
    if (!['official', 'listing', 'search'].includes(item.source?.level)) bad('source.level must be official, listing or search')
    if (!item.deadlines.length && !item.startsOn && !item.alwaysOpen) bad('needs a deadline, a start date or alwaysOpen')
    if (!['online', 'in-person'].includes(item.location.mode)) bad('location.mode must be online or in-person')
    if (item.location.mode === 'in-person' && !(item.location.city && /^[A-Z]{2}$/.test(item.location.country || ''))) bad('in-person listings need a city and a two-letter country')
    if (!item.commitment.label || !item.cost.label) bad('commitment and cost need labels')
    if (item.eligibility.minEducation && !EDUCATION[item.eligibility.minEducation]) bad('unknown education level')
  }
  return errors
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(await readFile(new URL('../data/opportunities.json', import.meta.url), 'utf8'))
  const errors = checkData(data), today = localDate()
  if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
  const closed = data.opportunities.filter(o => timing(o, today).state === 'closed')
  const stale = data.opportunities.filter(o => daysBetween(o.source.checkedOn, today) > 30)
  console.log(`${data.opportunities.length} listings are valid. ${closed.length} have closed. ${stale.length} were last checked more than 30 days ago.`)
  for (const item of stale) console.log(`  Check again: ${item.title} ${item.source.url}`)
}
