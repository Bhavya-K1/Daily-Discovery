import { EDUCATION, EDUCATION_RANK } from './options.js'
import { timing } from './dates.js'

const ALIASES = { bangalore: 'bengaluru', bombay: 'mumbai', madras: 'chennai', calcutta: 'kolkata', gurgaon: 'gurugram', 'new delhi': 'delhi' }
export const cityKey = city => {
  const key = (city || '').trim().toLowerCase()
  return ALIASES[key] || key
}

export function scopeOf(item, profile) {
  if (item.location.mode === 'online') return 'remote'
  return item.location.country === profile.country ? 'local' : 'global'
}
export const inYourCity = (item, profile) =>
  scopeOf(item, profile) === 'local' && !!cityKey(profile.city) && cityKey(item.location.city) === cityKey(profile.city)

// Returns the outcome of each published rule. Missing profile answers never count against someone.
export function checkEligibility(item, profile) {
  const rule = item.eligibility
  const failed = [], unknown = [], passed = []
  const test = (known, ok, pass, fail, ask) => {
    if (!known) unknown.push(ask)
    else if (ok) passed.push(pass)
    else failed.push(fail)
  }
  if (rule.citizenship) {
    test(!!profile.citizenship, rule.citizenship.includes(profile.citizenship),
      'Your citizenship is on the eligible list', 'Your citizenship is not on the eligible list', 'Your citizenship is on the eligible list')
  }
  if (rule.excludedResidence) {
    test(!!profile.country, !rule.excludedResidence.includes(profile.country),
      'Open to people in your country', 'Not open to people living in your country', 'Your country is accepted')
  }
  if (rule.minAge != null) {
    test(profile.age != null, profile.age >= rule.minAge,
      `You are ${rule.minAge} or older`, `You must be ${rule.minAge} or older`, `You are ${rule.minAge} or older`)
  }
  if (rule.maxAge != null) {
    test(profile.age != null, profile.age <= rule.maxAge,
      `You are ${rule.maxAge} or younger`, `You must be ${rule.maxAge} or younger`, `You are ${rule.maxAge} or younger`)
  }
  if (rule.minEducation) {
    const need = EDUCATION[rule.minEducation].toLowerCase()
    if (rule.finalYearOk && profile.education === 'bachelor-current') unknown.push('You are in your final year')
    else {
      test(!!profile.education, EDUCATION_RANK[profile.education] >= EDUCATION_RANK[rule.minEducation],
        `You have a ${need} or higher`, `You need a ${need}`, `You have a ${need}`)
    }
  }
  if (rule.minExperienceYears != null) {
    test(profile.experienceYears != null, profile.experienceYears >= rule.minExperienceYears,
      `You have ${rule.minExperienceYears} or more years of experience`, `You need ${rule.minExperienceYears} years of experience`, `You have ${rule.minExperienceYears} years of experience`)
  }
  if (rule.studentRule) {
    const wantsStudent = rule.studentRule === 'students-only'
    test(profile.isStudent != null, profile.isStudent === wantsStudent,
      wantsStudent ? 'You are a student' : 'You are not a student',
      wantsStudent ? 'Only students can apply' : 'Students cannot attend',
      wantsStudent ? 'You are a student' : 'You are not a student')
  }
  if (rule.group === 'women') {
    test(profile.isWoman != null, profile.isWoman === true, 'Open to women', 'For women-led teams', 'You are a woman, as this is for women-led teams')
  }
  const toConfirm = [...unknown, ...rule.confirm]
  return { status: failed.length ? 'ineligible' : toConfirm.length ? 'check' : 'eligible', failed, toConfirm, passed }
}

// A hard gate, applied before anything is ranked.
export function gate(item, profile, today, reports = {}) {
  if (timing(item, today).state === 'closed') return { ok: false, kind: 'expired', reason: 'The closing date has passed' }
  if (reports[item.id]) return { ok: false, kind: 'reported', reason: 'You told us you are not eligible' }
  const eligibility = checkEligibility(item, profile)
  if (eligibility.status === 'ineligible') return { ok: false, kind: 'ineligible', reason: eligibility.failed.join('. ') }
  const scope = scopeOf(item, profile)
  if (scope === 'global' && profile.travel !== 'international') return { ok: false, kind: 'travel', reason: 'Outside the area you want to travel in' }
  if (scope === 'local' && profile.travel === 'none' && !inYourCity(item, profile)) return { ok: false, kind: 'travel', reason: 'Outside your city' }
  return { ok: true, eligibility, scope }
}
