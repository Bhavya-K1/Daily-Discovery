import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { timing, daysBetween, addDays, isDate } from '../src/engine/dates.js'
import { checkEligibility, gate } from '../src/engine/eligibility.js'
import { buildShortlist, rankAll, learnedWeights, score, explain, recentCounts, LEARNED_LIMIT } from '../src/engine/ranking.js'
import { dueReminders, calendarFile } from '../src/engine/reminders.js'
import { personalMetrics, retention, weeklyOpenRate } from '../src/engine/metrics.js'
import { normalise, pickNews, topicOf } from '../src/news.js'
import { checkData } from '../tools/check-data.mjs'
import { createStore } from '../src/store.js'

const TODAY = '2027-01-10'
const rules = { citizenship: null, excludedResidence: null, minAge: null, maxAge: null, minEducation: null, finalYearOk: false, minExperienceYears: null, studentRule: null, group: null, confirm: [] }
// Test listings are invented. They never appear in the app.
const make = (id, over = {}, elig = {}) => ({
  id, title: id, organisation: 'Test', category: 'course', summary: 's', url: 'https://example.org/', nextAction: 'Go',
  location: { mode: 'online', city: null, country: null }, opensOn: null, deadlines: [{ date: '2027-01-30', label: 'Closes' }],
  startsOn: null, endsOn: null, alwaysOpen: false, dateNote: null, commitment: { label: 'x', hoursPerWeek: 2, fullTime: false },
  cost: { type: 'free', label: 'Free' }, goals: ['learn'], interests: ['ai'], source: { url: 'https://example.org/', level: 'official', checkedOn: TODAY },
  ...over, eligibility: { ...rules, ...elig }
})
const profile = { goals: ['learn', 'network'], interests: ['ai', 'product'], categories: ['course', 'event'], country: 'IN', citizenship: 'IN', city: 'Bengaluru', travel: 'international', education: 'bachelor', isStudent: false, experienceYears: 4, age: 27, isWoman: null, hoursPerWeek: 5, openToFullTime: false, shortlistSize: 7 }
const inPerson = (city, country) => ({ location: { mode: 'in-person', city, country } })
const context = { today: TODAY, reports: {}, learned: {}, recentlyShown: {} }

test('dates: a deadline counts through its last day, then closes', () => {
  const item = make('a', { deadlines: [{ date: TODAY, label: 'x' }] })
  assert.equal(timing(item, TODAY).days, 0)
  assert.equal(timing(item, '2027-01-11').state, 'closed')
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1)
  assert.equal(addDays('2027-03-01', -1), '2027-02-28')
  assert.equal(isDate('2027-02-30'), false)
})
test('dates: moves to the next round, and events close after they start', () => {
  const rounds = make('a', { deadlines: [{ date: '2027-01-05', label: 'one' }, { date: '2027-03-01', label: 'two' }] })
  assert.equal(timing(rounds, TODAY).label, 'two')
  assert.equal(timing(make('b', { deadlines: [], startsOn: '2027-01-09' }), TODAY).state, 'closed')
  assert.equal(timing(make('c', { deadlines: [], alwaysOpen: true }), TODAY).kind, 'always')
})
test('eligibility: each rule can remove a listing', () => {
  for (const elig of [{ citizenship: ['KE'] }, { excludedResidence: ['IN'] }, { minAge: 30 }, { maxAge: 26 }, { minEducation: 'master' }, { minExperienceYears: 5 }, { studentRule: 'students-only' }]) {
    assert.equal(checkEligibility(make('x', {}, elig), profile).status, 'ineligible', JSON.stringify(elig))
  }
  assert.equal(checkEligibility(make('x', {}, { group: 'women' }), { ...profile, isWoman: false }).status, 'ineligible')
})
test('eligibility: a blank answer asks for a check and never removes a listing', () => {
  const blank = { ...profile, citizenship: '', country: '', age: null, education: '', isStudent: null, experienceYears: null, isWoman: null }
  const strict = make('x', {}, { citizenship: ['KE'], excludedResidence: ['RU'], minAge: 30, minEducation: 'master', minExperienceYears: 5, studentRule: 'students-only', group: 'women' })
  const result = checkEligibility(strict, blank)
  assert.equal(result.status, 'check')
  assert.equal(result.failed.length, 0)
  assert.equal(result.toConfirm.length, 7)
})
test('eligibility: final-year students are asked to check, others are not', () => {
  const item = make('x', {}, { minEducation: 'bachelor', finalYearOk: true })
  assert.equal(checkEligibility(item, { ...profile, education: 'bachelor-current' }).status, 'check')
  assert.equal(checkEligibility(item, profile).status, 'eligible')
  assert.equal(checkEligibility(item, { ...profile, education: 'secondary' }).status, 'ineligible')
})
test('gate: respects travel limits and city aliases', () => {
  const here = make('a', inPerson('Bangalore', 'IN')), away = make('b', inPerson('Jaipur', 'IN')), abroad = make('c', inPerson('Berlin', 'DE'))
  const ok = travel => [here, away, abroad].map(i => gate(i, { ...profile, travel }, TODAY).ok)
  assert.deepEqual(ok('none'), [true, false, false])
  assert.deepEqual(ok('domestic'), [true, true, false])
  assert.deepEqual(ok('international'), [true, true, true])
})
test('shortlist: never contains expired, ineligible, reported or hidden listings', () => {
  const items = [make('good'), make('old', { deadlines: [{ date: '2027-01-01', label: 'x' }] }), make('no', {}, { minAge: 60 }), make('told'), make('hid')]
  const { picks, removed } = buildShortlist(items, profile, { ...context, reports: { told: {} }, hidden: ['hid'] })
  assert.deepEqual(picks.map(p => p.item.id), ['good'])
  assert.deepEqual(removed.map(r => r.kind).sort(), ['expired', 'ineligible', 'reported'])
})
test('shortlist: respects size, mixes scopes, caps categories and keeps an exploration place', () => {
  const items = [
    ...Array.from({ length: 12 }, (_, i) => make('course-' + i, { interests: ['ai', 'product'], goals: ['learn', 'network'] })),
    make('near', { category: 'event', ...inPerson('Bengaluru', 'IN') }), make('far', { category: 'event', ...inPerson('Berlin', 'DE') }),
    make('vol', { category: 'volunteering', goals: ['impact'], interests: ['culture'] }), make('gr', { category: 'grant', goals: ['funding'], interests: ['startups'] })
  ]
  const { picks } = buildShortlist(items, profile, context)
  assert.ok(picks.length >= 5 && picks.length <= 7)
  assert.deepEqual(new Set(picks.map(p => p.scope)), new Set(['local', 'remote', 'global']))
  assert.ok(picks.filter(p => p.item.category === 'course').length <= 3)
  assert.equal(picks.filter(p => p.role === 'explore').length, 1)
})
test('shortlist: the same inputs give the same picks', () => {
  const items = Array.from({ length: 20 }, (_, i) => make('i' + i))
  const run = list => buildShortlist(list, profile, context).picks.map(p => p.item.id)
  assert.deepEqual(run(items), run([...items].reverse()))
})
test('learning: feedback is bounded, fades and moves the ranking', () => {
  const like = n => Array.from({ length: n }, () => ({ id: 'a', tags: ['category:course', 'interest:ai'], direction: 1, at: TODAY + 'T09:00:00Z' }))
  assert.equal(learnedWeights(like(50), TODAY)['interest:ai'], 1)
  assert.ok(Math.abs(learnedWeights(like(1), addDays(TODAY, 30))['interest:ai'] - 0.175) < 1e-9)
  const item = make('a'), passed = gate(item, profile, TODAY)
  const up = score(item, profile, { ...context, learned: learnedWeights(like(50), TODAY) }, passed).parts.learned
  assert.ok(up > 0 && up <= LEARNED_LIMIT)
  const down = score(item, profile, { ...context, learned: { 'category:course': -1, 'interest:ai': -1 } }, passed).parts.learned
  assert.equal(down, -LEARNED_LIMIT)
  assert.equal(rankAll([item], profile, { ...context, learned: { 'category:course': -1 } }).kept.length, 1, 'learning never removes a listing')
})
test('ranking: recent repeats and full-time programmes drop', () => {
  const fresh = make('fresh'), seen = make('a-seen'), full = make('a-full', { commitment: { label: 'x', hoursPerWeek: null, fullTime: true } })
  const { kept } = rankAll([seen, full, fresh], profile, { ...context, recentlyShown: recentCounts({ '2027-01-09': { picks: [{ id: 'a-seen' }] } }, TODAY) })
  assert.deepEqual(kept.map(k => k.item.id), ['fresh', 'a-seen', 'a-full'])
})
test('explanation: mentions only things that matched', () => {
  const item = make('a', { goals: ['learn', 'funding'], interests: ['ai', 'culture'] })
  const text = explain(item, profile, score(item, profile, context, gate(item, profile, TODAY)), 'remote')
  assert.match(text, /learn new skills/); assert.match(text, /AI/); assert.doesNotMatch(text, /culture|funding/)
})
test('reminders: one per threshold, only for saved items that are still open', () => {
  const item = make('a', { deadlines: [{ date: '2027-01-12', label: 'x' }] })
  const state = { saved: { a: {} }, outcomes: {}, remindersSeen: {}, settings: { reminderDays: [7, 2] } }
  const due = dueReminders([item], state, TODAY)
  assert.equal(due.length, 1); assert.equal(due[0].threshold, 2)
  assert.equal(dueReminders([item], { ...state, saved: {} }, TODAY).length, 0)
  assert.equal(dueReminders([item], { ...state, outcomes: { a: { status: 'applied' } } }, TODAY).length, 0)
  assert.equal(dueReminders([item], state, '2027-01-01').length, 0)
})
test('calendar file: escapes text, folds long lines and sets alarms', () => {
  const item = make('a', { title: 'One, two; three '.repeat(10), nextAction: 'A\nB' })
  const text = calendarFile(item, timing(item, TODAY), [7, 2], new Date('2027-01-10T00:00:00Z'))
  assert.ok(text.split('\r\n').every(l => Buffer.byteLength(l) <= 75))
  assert.match(text, /One\\, two\\; three/)
  assert.equal(text.match(/BEGIN:VALARM/g).length, 2)
  assert.match(text, /DTSTART;VALUE=DATE:20270130/); assert.match(text, /DTEND;VALUE=DATE:20270131/)
})
test('metrics: opening a page is never counted as applying', () => {
  const at = '2027-01-10T10:00:00Z', event = (name, props) => ({ name, at, props })
  const events = [event('shortlist_built', { ids: ['a', 'b', 'c', 'd'] }), event('link_opened', { id: 'a' }), event('link_opened', { id: 'b' }), event('opportunity_saved', { id: 'a' })]
  const none = personalMetrics(events, { outcomes: {}, reports: {} })
  assert.equal(none.openRate.value, 0.5); assert.equal(none.startRate.value, 0); assert.equal(none.completion.value, 0); assert.equal(none.savedToApplied.value, 0)
  const some = personalMetrics(events, { outcomes: { a: { id: 'a', status: 'applied' }, b: { id: 'b', status: 'started' } }, reports: { c: {} } })
  assert.equal(some.startRate.value, 1); assert.equal(some.completion.value, 0.5); assert.equal(some.savedToApplied.value, 1); assert.equal(some.ineligible.value, 0.25)
  assert.equal(personalMetrics([], { outcomes: {}, reports: {} }).openRate.value, null)
})
test('metrics: retention leaves out people who joined too recently', () => {
  const visits = (...dates) => dates.map(d => ({ name: 'app_opened', at: d + 'T12:00:00', props: {} }))
  const users = [visits('2027-01-01', '2027-01-08'), visits('2027-01-01'), visits('2027-01-09')]
  assert.deepEqual(retention(users, 7, TODAY), { top: 1, bottom: 2, value: 0.5 })
  assert.equal(weeklyOpenRate(users, TODAY).bottom, 2)
})
test('news: classifies, rejects unsafe links and alternates topics', () => {
  assert.equal(topicOf('OpenAI ships a model'), 'ai'); assert.equal(topicOf('Rain in Spain'), 'technology')
  const items = normalise([{ title: 'Bad', url: 'javascript:alert(1)', objectID: '7', points: 9 }, ...[1, 2, 3, 4, 5, 6].map(n => ({ title: `AI ${n}`, url: `https://e.org/${n}`, points: 100 + n }))], [{ title: 'Roadmaps', url: 'https://dev.to/x', positive_reactions_count: 1 }])
  assert.ok(items.every(i => i.url.startsWith('https://')))
  assert.deepEqual(normalise([], [{ title: 'Olá', url: 'https://dev.to/o', language: 'pt' }], [{ title: 'Seed round', url: 'https://e.org/s', points: 1 }]).map(i => i.topic), ['industry'])
  const picks = pickNews(items, profile)
  assert.equal(picks.length, 5); assert.equal(picks[0].topic, 'product')
})
test('store: survives corrupt or blocked storage and erases everything', () => {
  const memory = { getItem: () => '{bad', setItem() {}, removeItem() {} }
  assert.equal(createStore(memory).state.profile, null)
  const blocked = createStore({ getItem() { throw new Error() }, setItem() { throw new Error() }, removeItem() {} })
  blocked.track('x'); assert.equal(blocked.persistent, false)
  const data = {}, real = { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = v }, removeItem: k => { delete data[k] } }
  const store = createStore(real); store.track('x'); store.erase()
  assert.deepEqual(Object.keys(data), []); assert.equal(store.state.events.length, 0)
})
test('catalogue: every listing is valid and works in the engine', async () => {
  const data = JSON.parse(await readFile(new URL('../data/opportunities.json', import.meta.url), 'utf8'))
  assert.deepEqual(checkData(data), [])
  const { picks, removed } = buildShortlist(data.opportunities, profile, { ...context, today: '2026-12-23' })
  assert.equal(picks.length, 7)
  assert.equal(removed.find(r => r.item.id === 'startup-india-seed-fund').kind, 'expired')
  assert.equal(removed.find(r => r.item.id === 'si-global-professionals-2027').kind, 'ineligible')
})
