import { h, countries } from './dom.js'
import { GOALS, INTERESTS, CATEGORIES, EDUCATION, TRAVEL } from '../engine/options.js'

export const blankProfile = () => ({
  goals: [], interests: [], categories: [], country: '', citizenship: '', city: '', travel: 'international',
  education: '', isStudent: null, experienceYears: null, age: null, isWoman: null,
  hoursPerWeek: 5, openToFullTime: false, shortlistSize: 7
})

const chips = (draft, key, options) => h('div', { class: 'chips' }, Object.entries(options).map(([value, label]) =>
  h('label', { class: 'chip' },
    h('input', { type: 'checkbox', name: key, value, checked: draft[key].includes(value), onChange: e => {
      draft[key] = e.target.checked ? [...draft[key], value] : draft[key].filter(v => v !== value)
    } }), h('span', {}, label))))
const group = (legend, hint, content) => h('fieldset', {}, h('legend', {}, legend), hint && h('p', { class: 'hint' }, hint), content)
const field = (id, label, hint, control) => h('div', { class: 'field' },
  h('label', { for: id }, label), hint && h('p', { class: 'hint', id: id + '-hint' }, hint), control)
const select = (draft, key, entries, empty) => h('select', { id: key, onChange: e => { draft[key] = e.target.value } },
  empty && h('option', { value: '' }, empty),
  entries.map(([value, label]) => h('option', { value, selected: draft[key] === value }, label)))
const number = (draft, key, min, max, hint) => h('input', {
  id: key, type: 'number', inputmode: 'numeric', min, max, value: draft[key] ?? '', 'aria-describedby': hint && key + '-hint',
  onInput: e => { draft[key] = e.target.value === '' ? null : Number(e.target.value) }
})
const radios = (draft, key, options) => h('div', { class: 'chips' }, options.map(([value, label]) =>
  h('label', { class: 'chip' },
    h('input', { type: 'radio', name: key, checked: draft[key] === value, onChange: () => { draft[key] = value } }), h('span', {}, label))))

export const SECTIONS = [
  { title: 'What do you want to do next?', short: 'Goals and interests', build: d => [
    group('Goals', 'Choose at least one.', chips(d, 'goals', GOALS)),
    group('Interests', 'Choose at least one. These also shape your news.', chips(d, 'interests', INTERESTS))
  ], check: d => !d.goals.length ? 'Choose at least one goal.' : !d.interests.length ? 'Choose at least one interest.' : null },
  { title: 'What should we look for?', short: 'Opportunities and time', build: d => [
    group('Types of opportunity', 'We rank these higher and still show you something different each day.', chips(d, 'categories', CATEGORIES)),
    field('hoursPerWeek', 'Hours you can spare each week', null, number(d, 'hoursPerWeek', 1, 60)),
    group('Would you consider a full-time programme?', 'Such as a one-year fellowship.', radios(d, 'openToFullTime', [[true, 'Yes'], [false, 'Not now']])),
    field('shortlistSize', 'Picks in your daily shortlist', 'Between 5 and 10.', number(d, 'shortlistSize', 5, 10, true))
  ], check: d => !d.categories.length ? 'Choose at least one type of opportunity.'
    : !(d.hoursPerWeek >= 1 && d.hoursPerWeek <= 60) ? 'Enter between 1 and 60 hours a week.'
    : !(Number.isInteger(d.shortlistSize) && d.shortlistSize >= 5 && d.shortlistSize <= 10) ? 'Choose a shortlist of 5 to 10 picks.' : null },
  { title: 'Where can you take part?', short: 'Location and travel', build: d => [
    field('country', 'Country you live in', null, select(d, 'country', countries, 'Choose a country')),
    field('city', 'City', 'Used to find events near you.', h('input', { id: 'city', type: 'text', autocomplete: 'off', maxlength: 80, value: d.city, 'aria-describedby': 'city-hint', onInput: e => { d.city = e.target.value } })),
    group('How far would you travel?', 'Online opportunities always stay in.', radios(d, 'travel', Object.entries(TRAVEL)))
  ], check: d => !d.country ? 'Choose the country you live in.' : d.travel === 'none' && !d.city.trim() ? 'Enter your city, or choose a wider travel area.' : null },
  { title: 'What are you eligible for?', short: 'Eligibility', build: d => [
    h('p', { class: 'note' }, 'All of these are optional. Your answers stay in this browser. If you leave one blank, we ask you to check that rule instead of removing the listing.'),
    field('citizenship', 'Citizenship', null, select(d, 'citizenship', countries, 'Prefer not to say')),
    field('education', 'Highest education', null, select(d, 'education', Object.entries(EDUCATION), 'Prefer not to say')),
    group('Are you a student now?', null, radios(d, 'isStudent', [[true, 'Yes'], [false, 'No'], [null, 'Prefer not to say']])),
    field('experienceYears', 'Years of work experience', null, number(d, 'experienceYears', 0, 60)),
    field('age', 'Age', 'Some programmes have an age limit.', number(d, 'age', 13, 110, true)),
    group('Are you a woman?', 'Only used for programmes open to women.', radios(d, 'isWoman', [[true, 'Yes'], [false, 'No'], [null, 'Prefer not to say']]))
  ], check: d => d.age != null && !(Number.isInteger(d.age) && d.age >= 13 && d.age <= 110) ? 'Enter an age between 13 and 110, or leave it blank.'
    : d.experienceYears != null && !(d.experienceYears >= 0 && d.experienceYears <= 60) ? 'Enter between 0 and 60 years of experience, or leave it blank.' : null }
]
