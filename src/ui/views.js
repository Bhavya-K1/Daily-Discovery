import { h, link, formatDate, plural } from './dom.js'
import { listing, eligibilityText, whenBlock, place } from './listing.js'
import { SECTIONS, blankProfile } from './profile-form.js'
import { CATEGORIES, INTERESTS, SCOPES } from '../engine/options.js'
import { timing } from '../engine/dates.js'
import { explain, rankAll, learnedWeights } from '../engine/ranking.js'
import { dueReminders } from '../engine/reminders.js'
import { personalMetrics } from '../engine/metrics.js'
import { TOPICS, pickNews, followedTopics } from '../news.js'

const heading = (title, text) => h('div', { class: 'heading' }, h('h1', { tabindex: '-1' }, title), text && h('p', {}, text))

export function onboarding(ctx) {
  const view = ctx.view
  view.draft ||= blankProfile()
  view.step ||= 0
  const section = SECTIONS[view.step], last = view.step === SECTIONS.length - 1
  const error = h('p', { class: 'error', role: 'alert' })
  const go = step => { view.step = step; ctx.render({ top: true }) }
  return h('form', { class: 'onboarding', novalidate: true, onSubmit: e => {
    e.preventDefault()
    const problem = section.check(view.draft)
    if (problem) { error.textContent = problem; return }
    if (last) ctx.finishOnboarding(view.draft)
    else go(view.step + 1)
  } },
    view.step === 0 && h('p', { class: 'lead' }, 'A small daily shortlist of opportunities you can actually take up. Answer a few questions to build yours.'),
    h('p', { class: 'step' }, `Step ${view.step + 1} of ${SECTIONS.length}`),
    h('h1', { tabindex: '-1' }, section.title),
    section.build(view.draft), error,
    h('div', { class: 'actions' },
      h('button', { class: 'button', type: 'submit' }, last ? 'See my shortlist' : 'Continue'),
      view.step > 0 && h('button', { class: 'quiet', type: 'button', onClick: () => go(view.step - 1) }, 'Back')))
}

const REMOVED_LABELS = { expired: 'closed', ineligible: 'you do not meet a rule', travel: 'outside your travel area', reported: 'you marked yourself not eligible' }
function removedSentence(removed) {
  const counts = {}
  for (const r of removed) counts[r.kind] = (counts[r.kind] || 0) + 1
  return Object.entries(counts).map(([kind, n]) => `${n} ${REMOVED_LABELS[kind]}`).join(', ')
}

function newsSection(ctx) {
  const { news, newsError } = ctx.view, profile = ctx.store.state.profile
  const followed = followedTopics(profile)
  let body
  if (news) {
    const picks = pickNews(news.items, profile)
    body = picks.length ? h('ol', {}, picks.map(n => h('li', {},
      link(n.url, { onClick: () => ctx.store.track('news_opened', { topic: n.topic, source: n.source }) }, n.title),
      h('span', {}, `${TOPICS[n.topic]} on ${n.source}`)))) : h('p', {}, 'No recent headlines match your interests.')
  } else if (newsError) body = [h('p', {}, 'News could not be loaded. Your shortlist is not affected.'), h('button', { class: 'quiet', onClick: () => ctx.fetchNews(true) }, 'Try again')]
  else body = h('p', {}, 'Loading headlines…')
  return h('aside', { class: 'news', 'aria-labelledby': 'news-title' },
    h('h2', { id: 'news-title' }, 'In the news'),
    h('p', { class: 'hint' }, followed.length ? `To read, not to apply for. Based on your interests: ${followed.map(t => TOPICS[t]).join(', ')}.` : 'To read, not to apply for.'), body)
}

export function outcomeQuestion(ctx, item) {
  return h('div', { class: 'question' },
    h('p', {}, 'You opened ', h('strong', {}, item.title), '. What happened next?'),
    h('div', { class: 'feedback' },
      [['applied', 'I applied or registered'], ['started', 'I started'], ['not-yet', 'Not yet'], ['declined', 'I decided against it']].map(([status, label]) =>
        h('button', { onClick: () => ctx.setOutcome(item, status) }, label))))
}

export function today(ctx) {
  const { state } = ctx.store, plan = ctx.shortlist()
  const reminders = dueReminders(ctx.items, state, ctx.today).filter(r => !r.seen || ctx.view.shownReminders.has(r.key))
  const waiting = ctx.unanswered()[0]
  const shown = plan.entries.filter(e => !state.dismissed[e.item.id] && !state.reports[e.item.id])
  const hidden = plan.entries.length - shown.length
  const rating = state.events.filter(e => e.name === 'relevance_rated' && e.props.date === ctx.today).at(-1)?.props.score
  const checks = shown.filter(e => e.eligibility.status === 'check').length
  return h('div', { class: 'today' },
    h('div', { class: 'briefing' },
      heading(formatDate(ctx.today, { weekday: 'long', day: 'numeric', month: 'long' }),
        plan.entries.length ? `${plural(shown.length, 'pick')} for you today${checks ? `. ${checks} ${checks === 1 ? 'has a rule' : 'have rules'} to check before you apply` : ''}.` : null),
      reminders.length > 0 && h('section', { class: 'reminders', 'aria-labelledby': 'rem-title' }, h('h2', { id: 'rem-title' }, 'Coming up from your saved list'),
        h('ul', {}, reminders.map(r => h('li', {},
          h('span', {}, h('strong', {}, r.when.days === 0 ? 'Today' : `In ${plural(r.when.days, 'day')}`), ` ${r.item.title}`),
          h('span', { class: 'actions' }, link(r.item.url, { onClick: () => ctx.opened(r.item.id, 'reminder') }, 'Open page'),
            h('button', { class: 'text', onClick: () => ctx.hideReminder(r.key) }, 'Hide')))))),
      waiting && outcomeQuestion(ctx, waiting),
      h('section', { 'aria-label': 'Today’s shortlist' },
        shown.map(e => listing(ctx, e, { reason: explain(e.item, state.profile, e, e.scope, e.role === 'explore'), explore: e.role === 'explore' })),
        !shown.length && h('div', { class: 'empty' }, h('h2', {}, plan.entries.length ? 'You have cleared today’s shortlist' : 'Nothing fits today'),
          h('p', {}, plan.entries.length ? 'A new one arrives tomorrow.' : 'We would rather show nothing than something you cannot take up. Try a wider travel area or more interests.'),
          h('a', { href: plan.entries.length ? '#/explore' : '#/preferences' }, plan.entries.length ? 'Browse everything open to you' : 'Change my preferences'))),
      shown.length > 0 && h('section', { class: 'finish' },
        h('h2', {}, 'That’s everything for today'),
        h('p', {}, `We left out ${plural(plan.removed.length, 'listing')}${plan.removed.length ? ` (${removedSentence(plan.removed)})` : ''}. `, h('a', { href: '#/explore?removed' }, 'See what was removed')),
        hidden > 0 && h('p', {}, `You hid ${plural(hidden, 'pick')} today.`),
        h('fieldset', { class: 'rating' }, h('legend', {}, 'How relevant was this shortlist?'),
          h('div', {}, [1, 2, 3, 4, 5].map(n => h('button', { type: 'button', 'aria-pressed': String(rating === n), 'data-focus': 'rate-' + n, 'aria-label': `${n} out of 5`, onClick: () => ctx.rate(n) }, n))),
          h('p', { class: 'hint' }, '1 is not relevant. 5 is very relevant.')))),
    newsSection(ctx))
}

export function explore(ctx) {
  const { state } = ctx.store, view = ctx.view
  view.filters ||= { scope: 'all', category: 'all', eligible: 'all', free: false }
  if (location.hash.endsWith('?removed')) view.showRemoved = true
  const f = view.filters
  const { kept, removed } = rankAll(ctx.items, state.profile, ctx.rankContext())
  const results = kept.filter(e => !state.dismissed[e.item.id] && (f.scope === 'all' || e.scope === f.scope) &&
    (f.category === 'all' || e.item.category === f.category) && (f.eligible === 'all' || e.eligibility.status === 'eligible') &&
    (!f.free || ['free', 'funded'].includes(e.item.cost.type)))
  const set = (key, value) => { f[key] = value; ctx.store.track('filter_used', { filter: key, value: String(value) }); ctx.render() }
  const hidden = ctx.items.filter(i => state.dismissed[i.id])
  return h('div', { class: 'column' },
    heading('Explore', 'Everything in the catalogue that is open and fits your eligibility and travel area.'),
    h('div', { class: 'filters' },
      h('div', { class: 'segments', role: 'group', 'aria-label': 'Location' }, [['all', 'All'], ...Object.entries(SCOPES)].map(([value, label]) =>
        h('button', { 'aria-pressed': String(f.scope === value), 'data-focus': 'scope-' + value, onClick: () => set('scope', value) }, label))),
      h('label', { class: 'inline' }, h('span', {}, 'Type'), h('select', { 'data-focus': 'f-cat', onChange: e => set('category', e.target.value) },
        h('option', { value: 'all' }, 'All types'), Object.entries(CATEGORIES).map(([v, l]) => h('option', { value: v, selected: f.category === v }, l)))),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'data-focus': 'f-el', checked: f.eligible !== 'all', onChange: e => set('eligible', e.target.checked ? 'yes' : 'all') }), 'No rules to check'),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'data-focus': 'f-free', checked: f.free, onChange: e => set('free', e.target.checked) }), 'Free or funded')),
    h('p', { class: 'hint', role: 'status' }, `${plural(results.length, 'opportunity', 'opportunities')}. Local means in your country, and Global means in person abroad.`),
    results.map(e => listing(ctx, e, { reason: explain(e.item, state.profile, e, e.scope) })),
    !results.length && h('div', { class: 'empty' }, h('h2', {}, 'No matches'), h('p', {}, 'Try another location or type.'),
      h('button', { class: 'quiet', onClick: () => { view.filters = null; ctx.render() } }, 'Clear filters')),
    h('section', { class: 'removed' },
      h('button', { class: 'quiet', 'aria-expanded': String(!!view.showRemoved), 'data-focus': 'removed', onClick: () => { view.showRemoved = !view.showRemoved; if (location.hash.includes('?')) history.replaceState(null, '', '#/explore'); ctx.render() } },
        `${view.showRemoved ? 'Hide' : 'Show'} what was removed (${removed.length + hidden.length})`),
      view.showRemoved && h('ul', {},
        removed.map(r => h('li', {}, h('button', { class: 'title', onClick: () => ctx.openDetail({ item: r.item, eligibility: ctx.eligibility(r.item) }) }, r.item.title), h('span', {}, r.reason + '.'),
          r.kind === 'reported' && h('button', { class: 'text', onClick: () => ctx.unhide(r.item) }, 'Put back'))),
        hidden.filter(i => !removed.some(r => r.item.id === i.id)).map(i => h('li', {}, h('span', {}, i.title), h('span', {}, 'You said you were not interested.'), h('button', { class: 'text', onClick: () => ctx.unhide(i) }, 'Put back'))))))
}

export function saved(ctx) {
  const { state } = ctx.store
  const tracked = ctx.items.filter(i => state.saved[i.id] || state.opened[i.id] || ['applied', 'started', 'declined'].includes(state.outcomes[i.id]?.status))
  const status = i => state.outcomes[i.id]?.status
  const byDate = (a, b) => (timing(a, ctx.today).date || '9999').localeCompare(timing(b, ctx.today).date || '9999')
  const closed = i => timing(i, ctx.today).state === 'closed'
  const groups = [
    ['To do', tracked.filter(i => (state.saved[i.id] || status(i) === 'started') && !['applied', 'declined'].includes(status(i)) && !closed(i)).sort(byDate)],
    ['Opened, not saved', tracked.filter(i => !state.saved[i.id] && state.opened[i.id] && (!status(i) || status(i) === 'not-yet') && !closed(i))],
    ['Applied or registered', tracked.filter(i => status(i) === 'applied')],
    ['Closed or decided against', tracked.filter(i => status(i) !== 'applied' && (status(i) === 'declined' || closed(i)))]
  ]
  return h('div', { class: 'column' },
    heading('Saved', 'Track what you plan to do. You tell us when you have applied, as opening a page does not count.'),
    !tracked.length && h('div', { class: 'empty' }, h('h2', {}, 'Nothing saved yet'), h('p', {}, 'Save a pick to get a reminder before it closes.'), h('a', { href: '#/today' }, 'Go to today’s shortlist')),
    groups.filter(([, items]) => items.length).map(([title, items]) => h('section', { class: 'tracked' }, h('h2', {}, title),
      items.map(item => h('article', {}, whenBlock(item, ctx.today),
        h('div', { class: 'listing-body' },
          h('h3', {}, h('button', { class: 'title', onClick: () => ctx.openDetail({ item, eligibility: ctx.eligibility(item) }) }, item.title)),
          h('p', { class: 'meta' }, `${place(item)}. ${eligibilityText(ctx.eligibility(item)).text}.`),
          !['applied', 'declined'].includes(status(item)) && !closed(item) && h('p', { class: 'next' }, h('strong', {}, 'Next step. '), item.nextAction + '.'),
          h('div', { class: 'actions' },
            h('label', { class: 'inline' }, h('span', {}, 'Status'), h('select', { 'data-focus': 'st-' + item.id, 'aria-label': `Status of ${item.title}`, onChange: e => ctx.setOutcome(item, e.target.value) },
              [['not-yet', 'Not started'], ['started', 'Started'], ['applied', 'Applied or registered'], ['declined', 'Decided against']].map(([v, l]) => h('option', { value: v, selected: (status(item) || 'not-yet') === v }, l)))),
            link(item.url, { class: 'quiet', onClick: () => ctx.opened(item.id) }, 'Open page'),
            timing(item, ctx.today).date && h('button', { class: 'quiet', onClick: () => ctx.addToCalendar(item) }, 'Add to calendar'),
            state.saved[item.id] && h('button', { class: 'text', onClick: () => ctx.toggleSave(item) }, 'Remove'))))))))
}

export function insights(ctx) {
  const m = personalMetrics(ctx.store.state.events, ctx.store.state)
  const percent = (r, text) => ({ value: r.value == null ? 'No data' : `${Math.round(r.value * 100)}%`, text: r.value == null ? text[0] : `${r.top} of ${r.bottom} ${text[1]}` })
  const cards = [
    ['Picks you opened', percent(m.openRate, ['You have not had a shortlist yet.', 'picks shown to you'])],
    ['Opened, then started or applied', percent(m.startRate, ['You have not opened a page yet.', 'pages opened. You report this yourself'])],
    ['Opened, then applied', percent(m.completion, ['You have not opened a page yet.', 'pages opened. You report this yourself'])],
    ['Saved, then applied', percent(m.savedToApplied, ['You have not saved anything yet.', 'saved items'])],
    ['Picks flagged as not eligible', percent(m.ineligible, ['You have not had a shortlist yet.', 'picks shown to you'])],
    ['Reminders that led to action', percent(m.reminderAction, ['No reminders have been shown yet.', 'reminders, within 7 days'])],
    ['Relevance rating', { value: m.relevance.value == null ? 'No data' : `${m.relevance.value.toFixed(1)} of 5`, text: m.relevance.count ? `Average of ${plural(m.relevance.count, 'daily rating')}` : 'Rate a shortlist at the end of Today.' }]
  ]
  return h('div', { class: 'column' },
    heading('Insights', `Based only on your own activity in this browser, over ${plural(m.daysActive, 'day')} of use.`),
    h('dl', { class: 'metrics' }, cards.map(([label, c]) => h('div', {}, h('dt', {}, label), h('dd', {}, h('strong', { class: c.value === 'No data' ? 'none' : null }, c.value), h('span', {}, c.text))))),
    h('section', { class: 'plain' }, h('h2', {}, 'What this page cannot tell you'),
      h('p', {}, 'Weekly active users and Day 7 or Day 30 retention describe a group of people. This version has one user and sends no data anywhere, so it does not show them.')))
}

export function preferences(ctx) {
  const { state } = ctx.store, view = ctx.view
  view.edit ||= structuredClone(state.profile)
  const error = h('p', { class: 'error', role: 'alert' })
  const weights = Object.entries(learnedWeights(state.signals, ctx.today)).filter(([, w]) => Math.abs(w) >= 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
  const tagName = tag => { const [kind, id] = tag.split(':'); return (kind === 'category' ? CATEGORIES : INTERESTS)[id] }
  return h('div', { class: 'column' },
    heading('Preferences', 'Changes rebuild today’s shortlist.'),
    h('section', { class: 'plain' }, h('h2', {}, 'What we learned from your feedback'),
      weights.length ? [h('p', { class: 'hint' }, 'Each tap has a small effect that fades over time. It can never remove a type of opportunity.'),
        h('ul', { class: 'learned' }, weights.map(([tag, w]) => h('li', {}, h('span', {}, `${w > 0 ? 'More' : 'Less'}: ${tagName(tag)}`), h('button', { class: 'text', 'aria-label': `Forget ${tagName(tag)}`, onClick: () => ctx.forget(tag) }, 'Forget'))))]
        : h('p', {}, 'Nothing yet. Use Give feedback on a pick to adjust what you see.')),
    h('form', { novalidate: true, onSubmit: e => {
      e.preventDefault()
      const problem = SECTIONS.map(s => s.check(view.edit)).find(Boolean)
      if (problem) { error.textContent = problem; return }
      ctx.saveProfile(view.edit)
    } }, SECTIONS.map(s => h('section', { class: 'plain' }, h('h2', {}, s.short), s.build(view.edit))), error,
      h('div', { class: 'actions sticky' }, h('button', { class: 'button', type: 'submit' }, 'Save changes'))),
    h('section', { class: 'plain' }, h('h2', {}, 'Reminders'),
      h('p', {}, `Saved picks appear at the top of Today ${state.settings.reminderDays.join(' and ')} days before their date. Add a pick to your calendar to be reminded when Daily Discovery is closed.`),
      'Notification' in window && h('label', { class: 'tick' }, h('input', { type: 'checkbox', 'data-focus': 'notify', checked: state.settings.notifications, onChange: e => ctx.setNotifications(e.target.checked) }), 'Also notify me while this page is open')),
    h('section', { class: 'plain' }, h('h2', {}, 'Your data'),
      h('p', {}, 'Your profile, saved list and activity stay in this browser. Loading news contacts Hacker News and DEV, but sends them nothing from your profile.'),
      h('div', { class: 'actions' }, h('button', { class: 'quiet', onClick: () => ctx.exportData() }, 'Download my data'),
        view.confirmErase ? [h('span', {}, 'Delete everything? You cannot undo this.'), h('button', { class: 'quiet danger', 'data-focus': 'erase', onClick: () => ctx.erase() }, 'Delete it all'), h('button', { class: 'text', onClick: () => { view.confirmErase = false; ctx.render() } }, 'Keep my data')]
          : h('button', { class: 'quiet danger', 'data-focus': 'erase', onClick: () => { view.confirmErase = true; ctx.render() } }, 'Delete my data'))))
}
