const dayMs = 86_400_000;

export function dailyAverages(logs, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const buckets = new Map(Array.from({ length: 30 }, (_, index) => {
    const date = new Date(today - (29 - index) * dayMs).toISOString().slice(0, 10);
    return [date, { total: 0, count: 0 }];
  }));
  for (const log of logs) {
    const bucket = buckets.get(log.timestamp.slice(0, 10));
    if (bucket) {
      bucket.total += log.severity;
      bucket.count += 1;
    }
  }
  return Array.from(buckets, ([date, { total, count }]) => ({
    date,
    average: count ? total / count : null,
  }));
}
