import { h, download } from './dom.js'
import { createStore } from '../store.js'
import { loadNews } from '../news.js'
import { localDate, isDate, timing } from '../engine/dates.js'
import { checkEligibility, gate } from '../engine/eligibility.js'
import { buildShortlist, learnedWeights, recentCounts, score, tagsOf } from '../engine/ranking.js'
import { calendarFile, dueReminders } from '../engine/reminders.js'
import * as views from './views.js'
import { detail } from './listing.js'

const $ = id => document.getElementById(id)
const preview = new URLSearchParams(location.search).get('date')
// A date preview reads your data but never writes to it.
const readOnly = { getItem: key => localStorage.getItem(key), setItem() {}, removeItem() {} }
const store = isDate(preview) ? createStore(readOnly) : createStore()
const ROUTES = { today: 'Today', explore: 'Explore', saved: 'Saved', insights: 'Insights', preferences: 'Preferences' }
const route = () => { const name = location.hash.replace(/^#\/?/, '').split('?')[0]; return ROUTES[name] ? name : 'today' }
const freshView = () => ({ shownReminders: new Set() })
let toastTimer

const ctx = {
  store, items: [], view: freshView(), today: isDate(preview) ? preview : localDate(),

  rankContext() {
    const { state } = store
    return { today: ctx.today, reports: state.reports, learned: learnedWeights(state.signals, ctx.today), recentlyShown: recentCounts(state.shortlists, ctx.today) }
  },
  eligibility: item => checkEligibility(item, store.state.profile),

  // The shortlist is built once a day and kept, so the page does not refill as you work through it.
  shortlist() {
    const { state } = store, context = ctx.rankContext()
    if (!state.shortlists[ctx.today]) {
      const hidden = [...Object.keys(state.dismissed), ...Object.keys(state.saved),
        ...Object.values(state.outcomes).filter(o => o.status !== 'not-yet').map(o => o.id)]
      const built = buildShortlist(ctx.items, state.profile, { ...context, hidden })
      state.shortlists[ctx.today] = { picks: built.picks.map(p => ({ id: p.item.id, role: p.role })) }
      for (const date of Object.keys(state.shortlists).sort().slice(0, -14)) delete state.shortlists[date]
      store.track('shortlist_built', { date: ctx.today, ids: built.picks.map(p => p.item.id) })
    }
    const entries = [], removed = []
    for (const item of ctx.items) {
      const passed = gate(item, state.profile, ctx.today, state.reports)
      if (!passed.ok) { removed.push({ item, kind: passed.kind }); continue }
      const at = state.shortlists[ctx.today].picks.findIndex(p => p.id === item.id)
      if (at >= 0) entries.push({ at, item, role: state.shortlists[ctx.today].picks[at].role, scope: passed.scope, eligibility: passed.eligibility, ...score(item, state.profile, context, passed) })
    }
    return { entries: entries.sort((a, b) => a.at - b.at), removed }
  },
  unanswered: () => ctx.items.filter(i => store.state.opened[i.id] && !store.state.outcomes[i.id] && localDate(new Date(store.state.opened[i.id].at)) < ctx.today),

  opened(id, from = route()) {
    store.state.opened[id] ||= { at: new Date().toISOString() }
    store.track('link_opened', { id, from })
  },
  toggleSave(item) {
    const { state } = store
    if (state.saved[item.id]) { delete state.saved[item.id]; store.track('opportunity_unsaved', { id: item.id }); toast('Removed from your saved list') }
    else {
      state.saved[item.id] = { at: new Date().toISOString() }
      store.track('opportunity_saved', { id: item.id })
      toast(timing(item, ctx.today).date ? 'Saved. We will remind you here before the date' : 'Saved')
    }
    ctx.render()
  },
  feedback(item, name, change, message, undo) {
    change(store.state)
    store.track('feedback_given', { id: item.id, type: name })
    ctx.view.feedback = null
    ctx.render()
    toast(message, () => {
      undo(store.state)
      store.track('feedback_undone', { id: item.id, type: name })
      ctx.render()
    })
  },
  signal: (item, direction) => ({ id: item.id, tags: tagsOf(item), direction, at: new Date().toISOString() }),
  moreLike(item) {
    const signal = ctx.signal(item, 1)
    ctx.feedback(item, 'more-like-this', s => s.signals.push(signal), 'Noted. This will shape your next shortlist',
      s => { s.signals = s.signals.filter(x => x !== signal) })
  },
  notInterested(item) {
    const signal = ctx.signal(item, -1)
    ctx.feedback(item, 'not-interested', s => { s.dismissed[item.id] = { at: signal.at }; s.signals.push(signal) }, 'Hidden. You will see slightly less like this',
      s => { delete s.dismissed[item.id]; s.signals = s.signals.filter(x => x !== signal) })
  },
  // An eligibility problem says nothing about taste, so it does not change what is learned.
  notEligible(item) {
    ctx.feedback(item, 'not-eligible', s => { s.reports[item.id] = { at: new Date().toISOString() } }, 'Removed. Add details in Preferences to avoid similar misses',
      s => { delete s.reports[item.id] })
  },
  setOutcome(item, status) {
    const before = store.state.outcomes[item.id]
    store.state.outcomes[item.id] = { id: item.id, status, at: new Date().toISOString() }
    store.track('outcome_reported', { id: item.id, status })
    ctx.view.feedback = null
    ctx.render()
    toast({ applied: 'Marked as applied', started: 'Marked as started', declined: 'Marked as decided against', 'not-yet': 'Marked as not started' }[status], () => {
      if (before) store.state.outcomes[item.id] = before
      else delete store.state.outcomes[item.id]
      store.track('outcome_undone', { id: item.id })
      ctx.render()
    })
  },
  unhide(item) {
    const { state } = store
    delete state.dismissed[item.id]; delete state.reports[item.id]
    state.signals = state.signals.filter(s => !(s.id === item.id && s.direction < 0))
    store.track('listing_restored', { id: item.id })
    ctx.render()
  },
  forget(tag) {
    const { state } = store
    for (const s of state.signals) s.tags = s.tags.filter(t => t !== tag)
    state.signals = state.signals.filter(s => s.tags.length)
    store.track('learning_reset', { tag })
    ctx.render()
  },
  rate(value) { store.track('relevance_rated', { date: ctx.today, score: value }); ctx.render(); toast('Thanks for rating today’s shortlist') },

  finishOnboarding(profile) {
    store.state.profile = profile
    store.track('onboarding_completed', { goals: profile.goals.length, interests: profile.interests.length, categories: profile.categories.length })
    ctx.view = freshView()
    location.hash = '#/today'
    ctx.render({ top: true })
    ctx.fetchNews()
  },
  saveProfile(profile) {
    store.state.profile = structuredClone(profile)
    delete store.state.shortlists[ctx.today]
    store.track('profile_updated')
    ctx.view.edit = null
    ctx.render()
    toast('Saved. Today’s shortlist has been rebuilt')
  },

  openDetail(entry, reason) {
    store.track('opportunity_viewed', { id: entry.item.id })
    $('detail').replaceChildren(...detail(ctx, entry, reason).flat(Infinity).filter(Boolean))
    $('detail').showModal()
    $('detail').scrollTop = 0
  },
  closeDetail: () => $('detail').close(),
  addToCalendar(item) {
    const when = timing(item, ctx.today)
    download(`${item.id}.ics`, calendarFile(item, when, store.state.settings.reminderDays), 'text/calendar')
    store.track('calendar_exported', { id: item.id })
  },
  hideReminder(key) { ctx.view.shownReminders.delete(key); ctx.render() },
  async setNotifications(on) {
    if (on && Notification.permission !== 'granted') on = await Notification.requestPermission() === 'granted'
    store.state.settings.notifications = on
    store.save()
    ctx.render()
    if (!on && Notification.permission === 'denied') toast('Your browser is blocking notifications for this page')
  },
  exportData() { download('daily-discovery-data.json', store.exportText(), 'application/json') },
  erase() { store.erase(); ctx.view = freshView(); history.replaceState(null, '', location.pathname + location.search); ctx.render({ top: true }); toast('Your data has been deleted') },

  async fetchNews(force) {
    ctx.view.newsError = false
    if (force) ctx.render()
    try { ctx.view.news = await loadNews({ force }) } catch { ctx.view.newsError = true }
    if (store.state.profile && route() === 'today') ctx.render()
  },

  render({ top } = {}) {
    const focus = document.activeElement?.dataset?.focus, ready = !!store.state.profile, name = route()
    $('top').replaceChildren(
      h('a', { class: 'brand', href: '#/today' }, h('img', { src: 'src/ui/icon.svg', alt: '', width: 28, height: 28 }), 'Daily Discovery'),
      ready ? h('nav', { 'aria-label': 'Main' }, Object.entries(ROUTES).map(([key, label]) => h('a', { href: '#/' + key, 'aria-current': key === name ? 'page' : null }, label))) : '')
    if (ready && name === 'today') noteReminders()
    const notices = [
      isDate(preview) && h('p', { class: 'banner' }, `Previewing ${preview}. Nothing you do here is saved.`),
      !store.persistent && h('p', { class: 'banner' }, 'This browser is not saving your changes. They will be lost when you close the page.')
    ].filter(Boolean)
    $('main').replaceChildren(...notices, ready ? views[name](ctx) : views.onboarding(ctx))
    document.title = ready ? `${ROUTES[name]} | Daily Discovery` : 'Daily Discovery'
    if (top) { scrollTo(0, 0); $('main').querySelector('h1')?.focus({ preventScroll: true }) }
    else if (focus) document.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true })
  }
}

function noteReminders() {
  for (const r of dueReminders(ctx.items, store.state, ctx.today)) {
    if (r.seen) continue
    store.state.remindersSeen[r.key] = true
    ctx.view.shownReminders.add(r.key)
    store.track('reminder_shown', { id: r.item.id, days: r.when.days })
    if (store.state.settings.notifications && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification(r.item.title, { body: r.when.days === 0 ? 'Today' : `${r.when.days} days left`, tag: r.key }) } catch {}
    }
  }
}

function toast(message, undo) {
  clearTimeout(toastTimer)
  $('toast').replaceChildren(h('span', {}, message), undo ? h('button', { onClick: () => { $('toast').replaceChildren(); undo() } }, 'Undo') : '')
  toastTimer = setTimeout(() => $('toast').replaceChildren(), undo ? 10000 : 4000)
}

$('detail').addEventListener('click', e => { if (e.target === $('detail')) ctx.closeDetail() })
addEventListener('hashchange', () => { ctx.view.feedback = null; ctx.view.edit = null; ctx.view.confirmErase = false; ctx.render({ top: true }) })
// A page left open overnight moves to the new day.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || isDate(preview) || ctx.today === localDate()) return
  ctx.today = localDate()
  ctx.render()
  if (store.state.profile) ctx.fetchNews()
})

try {
  const response = await fetch('data/opportunities.json')
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  ctx.items = (await response.json()).opportunities
  if (store.state.profile) store.track('app_opened')
  ctx.render()
  if (store.state.profile) ctx.fetchNews()
} catch (error) {
  console.error(error)
  $('main').replaceChildren(h('div', { class: 'empty' }, h('h1', {}, 'The catalogue could not be loaded'), h('p', {}, 'Start the app with npm start, then reload this page.')))
}
