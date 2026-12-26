// Everything a person enters stays in this browser. Nothing here is sent to a server.
const KEY = 'daily-discovery/v1'
const MAX_EVENTS = 5000
const fresh = () => ({
  version: 1, profile: null, saved: {}, opened: {}, outcomes: {}, reports: {}, dismissed: {}, signals: [],
  shortlists: {}, remindersSeen: {}, settings: { reminderDays: [7, 2], notifications: false }, events: []
})

export function createStore(storage = window.localStorage) {
  let state = fresh(), persistent = true
  try {
    const read = storage.getItem(KEY)
    if (read) {
      const parsed = JSON.parse(read)
      if (parsed.version === 1) state = { ...fresh(), ...parsed, settings: { ...fresh().settings, ...parsed.settings } }
    }
  } catch { persistent = false }
  const write = () => { try { storage.setItem(KEY, JSON.stringify(state)); persistent = true } catch { persistent = false } }
  const track = (name, props = {}) => {
    state.events.push({ name, at: new Date().toISOString(), props })
    if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS)
    write()
  }
  return {
    get state() { return state },
    get persistent() { return persistent },
    save: write,
    track,
    exportText: () => JSON.stringify(state, null, 2),
    erase() {
      state = fresh()
      try { storage.removeItem(KEY); storage.removeItem('daily-discovery/news') } catch { persistent = false }
    }
  }
}
