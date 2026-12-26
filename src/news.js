// Public headlines from Hacker News and DEV. The same request goes out for everyone,
// so neither service learns a reader's interests. Ranking happens in the browser.
const CACHE = 'daily-discovery/news'
const HOUR = 3600000
export const TOPICS = { product: 'Product', ai: 'AI', technology: 'Technology', industry: 'Industry' }
const RULES = [
  ['product', /\b(product (manag\w+|owner|strategy|design|discovery)|roadmaps?|user research|usability|ux|a\/b test\w*|pricing)\b/i],
  ['ai', /\b(ai|a\.i\.|llms?|gpt[-\w.]*|claude|opus|sonnet|deepseek|kimi|qwen|tokeni[sz]ers?|gemini|openai|anthropic|deepmind|mistral|machine learning|neural|chatbots?)\b/i],
  ['industry', /\b(startups?|funding|acqui\w+|layoffs?|ipo|revenue|antitrust|ceo|raises|founders?|lawsuit|sues|regulat\w+|billion)\b/i]
]
export const topicOf = title => RULES.find(([, rule]) => rule.test(title))?.[0] || 'technology'
const TOPIC_INTERESTS = {
  product: ['product', 'design'], ai: ['ai', 'data'],
  technology: ['software', 'open-source'], industry: ['startups', 'leadership']
}
export const followedTopics = profile => Object.keys(TOPICS).filter(t => TOPIC_INTERESTS[t].some(i => profile.interests.includes(i)))

const safeUrl = value => { try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) ? u.href : null } catch { return null } }
async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

const story = (h, topic) => ({
  title: h.title, url: safeUrl(h.url) || `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`,
  source: 'Hacker News', at: h.created_at, points: h.points, topic
})

export function normalise(hackerNews, dev, business = []) {
  const items = [
    ...hackerNews.map(h => story(h, topicOf(h.title || ''))),
    ...business.map(h => story(h, 'industry')),
    ...dev.filter(d => !d.language || d.language === 'en').map(d => ({ title: d.title, url: safeUrl(d.url), source: 'DEV', at: d.published_at, points: d.positive_reactions_count * 2, topic: 'product' }))
  ]
  const seen = new Set()
  return items.filter(i => i.title && i.url && !seen.has(i.url) && seen.add(i.url))
}

// Alternates between followed topics so that one busy topic cannot fill the section.
export function pickNews(items, profile, size = 5) {
  const followed = followedTopics(profile)
  const topics = followed.length ? followed : Object.keys(TOPICS)
  const queues = topics.map(t => items.filter(i => i.topic === t).sort((a, b) => b.points - a.points))
  const picks = []
  while (picks.length < size && queues.some(q => q.length)) {
    for (const queue of queues) if (queue.length && picks.length < size) picks.push(queue.shift())
  }
  return picks
}

export async function loadNews({ force = false } = {}) {
  if (!force) {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE))
      if (cached && Date.now() - cached.at < HOUR) return cached
    } catch {}
  }
  const since = Math.floor(Date.now() / 1000 / 3600) * 3600 - 4 * 86400
  const filter = encodeURIComponent(`points>80,created_at_i>${since}`)
  const results = await Promise.allSettled([
    get(`https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=100&numericFilters=${filter}`),
    get(`https://hn.algolia.com/api/v1/search?query=startup&restrictSearchableAttributes=title&tags=story&hitsPerPage=20&numericFilters=${encodeURIComponent(`points>10,created_at_i>${since - 10 * 86400}`)}`),
    get('https://dev.to/api/articles?tag=productmanagement&top=7&per_page=30')
  ])
  const [hn, business, dev] = results.map(r => r.status === 'fulfilled' ? r.value : null)
  const items = normalise(hn?.hits || [], Array.isArray(dev) ? dev : [], business?.hits || [])
  if (!items.length) throw new Error('No news source could be reached')
  const news = { at: Date.now(), items }
  try { localStorage.setItem(CACHE, JSON.stringify(news)) } catch {}
  return news
}
