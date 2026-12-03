/**
 * Lightweight TTL in-memory cache for repeated AI doubts and external API calls.
 */
class CacheService {
  constructor(defaultTtlMs = 1000 * 60 * 15, maxEntries = 500) {
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  clear() {
    this.store.clear();
  }

  stats() {
    let valid = 0;
    const now = Date.now();
    for (const [k, v] of this.store.entries()) {
      if (v.expiresAt > now) valid += 1;
      else this.store.delete(k);
    }
    return { entries: valid, maxEntries: this.maxEntries };
  }
}

module.exports = new CacheService();
