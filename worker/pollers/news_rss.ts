export function rssUrl(q: string, tier: string) {
  return (
    "https://news.google.com/rss/search?hl=en-IN&gl=IN&ceid=IN:en&q=" +
    encodeURIComponent(
      q + " when:" + (/live|upcoming_7d/.test(tier) ? "1d" : "7d"),
    )
  );
}
