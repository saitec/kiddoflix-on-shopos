// What the browser remembers between visits, in one record. Without storage the game simply forgets.
const KEY = 'kiddoflix.flight.1', EMPTY = { most: 0, runs: 0, told: [], sound: true, calm: null }

export class Store {
  constructor(at) { try { this.at = at ?? localStorage; this.data = { ...EMPTY, ...JSON.parse(this.at.getItem(KEY) ?? '{}') } } catch { this.data = { ...EMPTY, told: [] } } }
  set(change) { Object.assign(this.data, change); try { this.at.setItem(KEY, JSON.stringify(this.data)) } catch { /* private window */ } }
  told(id) { return this.data.told.includes(id) }
  tell(id) { if (!this.told(id)) this.set({ told: [...this.data.told, id] }) }
  /** Keep a flight; returns the most butterflies of any before it. */
  keep({ sent }) { const { most, runs } = this.data; this.set({ most: Math.max(most, sent), runs: runs + 1 }); return most }
}
