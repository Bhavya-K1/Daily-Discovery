import { GOAL_PHRASES, INTERESTS, CATEGORIES } from './options.js'
import { timing, addDays } from './dates.js'
import { gate, inYourCity } from './eligibility.js'

export const WEIGHTS = { goals: 30, interests: 25, category: 15, place: 10, timing: 10, effort: 10 }
export const LEARNED_LIMIT = 12
const HALF_LIFE_DAYS = 30
const FATIGUE_PER_DAY = 5, FATIGUE_LIMIT = 15
const CHECK_PENALTY = 6
const GOOD_MATCH = 40

const daysSince = (iso, today) => Math.max(0, (Date.parse(today + 'T00:00:00Z') - Date.parse(iso.slice(0, 10) + 'T00:00:00Z')) / 86400000)

// Feedback fades by half every 30 days, so one tap never defines someone for good.
export function learnedWeights(signals, today) {
  const weights = {}
  for (const s of signals) {
    const fade = 0.5 ** (daysSince(s.at, today) / HALF_LIFE_DAYS)
    for (const tag of s.tags) weights[tag] = (weights[tag] || 0) + s.direction * 0.35 * fade
  }
  for (const tag in weights) weights[tag] = Math.max(-1, Math.min(1, weights[tag]))
  return weights
}
export const tagsOf = item => [`category:${item.category}`, ...item.interests.map(i => `interest:${i}`)]

function timingScore(item, when, today) {
  if (item.opensOn && item.opensOn > today) return 0.4
  if (when.kind === 'always') return 0.5
  if (when.days <= 1) return 0.4
  return when.days <= 45 ? 1 : 0.6
}
function effortScore(item, profile) {
  if (item.commitment.fullTime) return profile.openToFullTime ? 1 : 0
  const need = item.commitment.hoursPerWeek
  if (need == null || !profile.hoursPerWeek) return 0.7
  return need <= profile.hoursPerWeek ? 1 : Math.max(0, 1 - (need - profile.hoursPerWeek) / 15)
}

export function score(item, profile, context, passed) {
  const { today, learned = {}, recentlyShown = {} } = context
  const goals = item.goals.filter(g => profile.goals.includes(g))
  const interests = item.interests.filter(i => profile.interests.includes(i))
  const near = inYourCity(item, profile)
  const when = timing(item, today)
  const parts = {
    goals: WEIGHTS.goals * Math.min(1, goals.length / Math.min(2, Math.max(1, profile.goals.length))),
    interests: WEIGHTS.interests * Math.min(1, interests.length / Math.min(2, Math.max(1, profile.interests.length))),
    category: profile.categories.includes(item.category) ? WEIGHTS.category : 0,
    place: WEIGHTS.place * (near ? 1 : passed.scope === 'remote' ? 0.8 : 0.6),
    timing: WEIGHTS.timing * timingScore(item, when, today),
    effort: WEIGHTS.effort * effortScore(item, profile)
  }
  const raw = tagsOf(item).reduce((sum, tag) => sum + (learned[tag] || 0), 0) * 6
  parts.learned = Math.max(-LEARNED_LIMIT, Math.min(LEARNED_LIMIT, raw))
  parts.seen = -Math.min(FATIGUE_LIMIT, (recentlyShown[item.id] || 0) * FATIGUE_PER_DAY)
  parts.uncertain = passed.eligibility.status === 'check' ? -CHECK_PENALTY : 0
  if (item.commitment.fullTime && !profile.openToFullTime) parts.fullTime = -15
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts, goals, interests, near, when }
}

const list = words => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`

// Every sentence comes from a fact that raised the score.
export function explain(item, profile, result, scope, explore = false) {
  const lines = []
  if (explore) lines.push(`This is outside your usual ${profile.categories.includes(item.category) ? 'interests' : 'categories'}. We keep one place open for something different.`)
  const goalText = result.goals.slice(0, 2).map(g => GOAL_PHRASES[g])
  const interestText = result.interests.slice(0, 2).map(i => i === 'ai' ? 'AI' : INTERESTS[i].toLowerCase())
  if (goalText.length) lines.push(`It fits your ${goalText.length > 1 ? 'goals' : 'goal'} to ${list(goalText)}.`)
  if (goalText.length && interestText.length) lines.push(`It covers ${list(interestText)}.`)
  else if (interestText.length) lines.push(`It covers ${list(interestText)}, which you chose as ${interestText.length > 1 ? 'interests' : 'an interest'}.`)
  else if (!explore && profile.categories.includes(item.category)) lines.push(`You asked for ${CATEGORIES[item.category].toLowerCase()}.`)
  if (result.near) lines.push('It takes place in your city.')
  else if (scope === 'remote' && profile.travel === 'none') lines.push('You can take part from home.')
  if (result.parts.learned >= 2) lines.push('You asked for more like this.')
  if (!lines.length) lines.push('It is open to you and close to the preferences you set.')
  return lines.join(' ')
}

export function rankAll(items, profile, context) {
  const kept = [], removed = []
  for (const item of items) {
    const passed = gate(item, profile, context.today, context.reports)
    if (!passed.ok) { removed.push({ item, kind: passed.kind, reason: passed.reason }); continue }
    const result = score(item, profile, context, passed)
    kept.push({ item, scope: passed.scope, eligibility: passed.eligibility, ...result })
  }
  kept.sort((a, b) => b.total - a.total || a.item.id.localeCompare(b.item.id))
  return { kept, removed }
}

// Best matches first, with a cap on each category, a place for each scope and one exploration slot.
export function buildShortlist(items, profile, context) {
  const size = Math.max(5, Math.min(10, profile.shortlistSize || 7))
  const hidden = new Set(context.hidden || [])
  const { kept, removed } = rankAll(items, profile, context)
  const pool = kept.filter(k => !hidden.has(k.item.id))
  const cap = Math.max(2, Math.ceil(size / 3))
  const picks = [], count = {}
  const has = entry => picks.some(p => p.item.id === entry.item.id)
  const add = (entry, role) => {
    picks.push({ ...entry, role })
    count[entry.item.category] = (count[entry.item.category] || 0) + 1
  }
  const room = entry => !has(entry) && (count[entry.item.category] || 0) < cap

  for (const scope of ['local', 'remote', 'global']) {
    const best = pool.find(p => p.scope === scope && p.total >= GOOD_MATCH && room(p))
    if (best) add(best, 'match')
  }
  const outside = pool.find(p => room(p) && (!profile.categories.includes(p.item.category) || !p.interests.length) && p.parts.learned > -6)
  if (outside && pool.length > size) add(outside, 'explore')
  for (const entry of pool) {
    if (picks.length >= size) break
    if (room(entry)) add(entry, 'match')
  }
  for (const entry of pool) {
    if (picks.length >= 5) break
    if (!has(entry)) add(entry, 'match')
  }
  picks.sort((a, b) => (a.role === 'explore') - (b.role === 'explore') || b.total - a.total || a.item.id.localeCompare(b.item.id))
  return { picks, removed }
}

export function recentCounts(shortlists, today, days = 5) {
  const counts = {}
  for (let i = 1; i <= days; i++) {
    for (const pick of shortlists[addDays(today, -i)]?.picks || []) counts[pick.id] = (counts[pick.id] || 0) + 1
  }
  return counts
}
