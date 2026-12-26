import { h, link, formatDate, plural, countryName } from './dom.js'
import { CATEGORY_SINGULAR } from '../engine/options.js'
import { timing } from '../engine/dates.js'

const SOURCES = {
  official: 'Checked on the organiser’s site',
  listing: 'Taken from an event listing, not the organiser’s own page',
  search: 'Taken from search results, as the organiser’s page could not be opened'
}
export const place = item => item.location.mode === 'online' ? 'Online' : `${item.location.city}, ${countryName(item.location.country)}`

export function whenBlock(item, today) {
  const when = timing(item, today)
  if (when.state === 'closed') return h('div', { class: 'when closed' }, h('span', { class: 'when-word' }, 'Closed'))
  if (when.kind === 'always') return h('div', { class: 'when open' }, h('span', { class: 'when-word' }, 'Open'), h('span', { class: 'when-label' }, item.dateNote || 'No deadline'))
  return h('div', { class: when.days <= 7 ? 'when soon' : 'when' },
    h('span', { class: 'when-number' }, when.days),
    h('span', { class: 'when-unit' }, `${when.days === 1 ? 'day' : 'days'} ${when.kind === 'start' ? 'to start' : 'left'}`),
    h('span', { class: 'when-label' }, formatDate(when.date, { day: 'numeric', month: 'short' })))
}

export function eligibilityText(eligibility) {
  if (eligibility.status === 'ineligible') return { tone: 'no', text: 'Not eligible' }
  if (eligibility.status === 'check') return { tone: 'check', text: `${plural(eligibility.toConfirm.length, 'rule')} to check` }
  return { tone: 'yes', text: eligibility.passed.length ? 'Looks eligible' : 'No restrictions found' }
}
const fact = (term, value, className) => h('div', { class: className }, h('dt', {}, term), h('dd', {}, value))

export function statusOf(state, id) {
  const outcome = state.outcomes[id]?.status
  return { applied: 'Applied', started: 'Started', declined: 'Decided against' }[outcome] || (state.saved[id] ? 'Saved' : null)
}

export function listing(ctx, entry, { reason, explore } = {}) {
  const { item, eligibility } = entry, { state } = ctx.store
  const eligible = eligibilityText(eligibility), saved = !!state.saved[item.id]
  const open = ctx.view.feedback === item.id, applied = state.outcomes[item.id]?.status === 'applied'
  const later = item.opensOn && item.opensOn > ctx.today
  return h('article', { class: 'listing', 'aria-labelledby': 't-' + item.id },
    whenBlock(item, ctx.today),
    h('div', { class: 'listing-body' },
      h('p', { class: 'meta' }, `${CATEGORY_SINGULAR[item.category]} from ${item.organisation}`,
        explore && h('span', { class: 'tag' }, 'Something different'),
        statusOf(state, item.id) && h('span', { class: 'tag done' }, statusOf(state, item.id))),
      h('h3', { id: 't-' + item.id }, h('button', { class: 'title', 'data-focus': 'title-' + item.id, onClick: () => ctx.openDetail(entry, reason) }, item.title)),
      h('p', { class: 'summary' }, item.summary),
      reason && h('p', { class: 'why' }, h('strong', {}, 'Why this matches you. '), reason),
      h('dl', { class: 'facts' },
        fact('Eligibility', eligible.text, 'elig ' + eligible.tone),
        fact('Commitment', item.commitment.label),
        fact('Cost', item.cost.label),
        fact('Where', place(item))),
      h('p', { class: 'next' }, h('strong', {}, later ? `Opens ${formatDate(item.opensOn)}. ` : 'Next step. '), item.nextAction + '.'),
      h('div', { class: 'actions' },
        link(item.url, { class: 'button', onClick: () => ctx.opened(item.id), 'aria-label': `Open page for ${item.title} in a new tab` }, 'Open page'),
        h('button', { class: 'quiet', 'aria-pressed': String(saved), 'data-focus': 'save-' + item.id, 'aria-label': `${saved ? 'Saved' : 'Save'}: ${item.title}`, onClick: () => ctx.toggleSave(item) }, saved ? 'Saved' : 'Save'),
        h('button', { class: 'quiet', 'aria-expanded': String(open), 'data-focus': 'fb-' + item.id, 'aria-label': `Give feedback on ${item.title}`, onClick: () => { ctx.view.feedback = open ? null : item.id; ctx.render() } }, 'Give feedback')),
      open && h('div', { class: 'feedback', role: 'group', 'aria-label': `Feedback on ${item.title}` },
        h('button', { onClick: () => ctx.moreLike(item) }, 'Show me more like this'),
        h('button', { onClick: () => ctx.notInterested(item) }, 'Not interested'),
        h('button', { onClick: () => ctx.notEligible(item) }, 'Not eligible'),
        !applied && h('button', { onClick: () => ctx.setOutcome(item, 'applied') }, 'Already applied'))))
}

export function detail(ctx, { item, eligibility }, reason) {
  const rows = (title, values, tone) => values.length && [h('h3', {}, title), h('ul', { class: 'rules ' + tone }, values.map(v => h('li', {}, v)))]
  const dates = [
    item.opensOn && ['Opens', item.opensOn], ...item.deadlines.map(d => [d.label, d.date]),
    item.startsOn && ['Starts', item.startsOn], item.endsOn && ['Ends', item.endsOn]
  ].filter(Boolean)
  const when = timing(item, ctx.today)
  return [
    h('button', { class: 'close quiet', onClick: () => ctx.closeDetail() }, 'Close'),
    h('p', { class: 'meta' }, `${CATEGORY_SINGULAR[item.category]} from ${item.organisation}`),
    h('h2', { id: 'detail-title' }, item.title),
    h('p', {}, item.summary),
    reason && h('p', { class: 'why' }, h('strong', {}, 'Why this matches you. '), reason),
    item.caution && h('p', { class: 'note' }, item.caution),
    h('h3', {}, 'Dates'),
    dates.length ? h('dl', { class: 'dates' }, dates.map(([label, date]) => fact(label, formatDate(date)))) : h('p', {}, item.dateNote || 'Open at any time.'),
    dates.length && item.dateNote && h('p', {}, item.dateNote + '.'),
    rows('You do not meet', eligibility.failed, 'no'),
    rows('Check before you apply', eligibility.toConfirm, 'check'),
    rows('You appear to meet', eligibility.passed, 'yes'),
    !eligibility.failed.length && !eligibility.toConfirm.length && !eligibility.passed.length && [h('h3', {}, 'Eligibility'), h('p', {}, 'We found no published restrictions. Confirm this on the organiser’s page.')],
    h('dl', { class: 'facts' }, fact('Commitment', item.commitment.label), fact('Cost', item.cost.label), fact('Where', place(item))),
    h('p', { class: 'next' }, h('strong', {}, 'Next step. '), item.nextAction + '.'),
    h('div', { class: 'actions' },
      link(item.url, { class: 'button', onClick: () => ctx.opened(item.id) }, 'Open page'),
      when.date && h('button', { class: 'quiet', onClick: () => ctx.addToCalendar(item) }, 'Add to calendar')),
    h('p', { class: 'source' }, SOURCES[item.source.level],
      ` on ${formatDate(item.source.checkedOn)}. `, link(item.source.url, {}, 'See the source'), '. Dates and rules can change.')
  ]
}
