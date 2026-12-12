const postDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Tokyo',
  dateStyle: 'long',
});

export function izumiTweetLabel(url: string) {
  const id = url.match(/^https:\/\/(?:x\.com|twitter\.com)\/izumimitsu1102\/status\/(\d{15,19})(?:[/?#]|$)/)?.[1];
  if (!id) return;
  const publishedAt = Number((BigInt(id) >> 22n) + 1288834974657n);
  return `${postDate.format(publishedAt)}泉光推文`;
}

export function tweetOrdinals(labels: (string | undefined)[]) {
  const totals = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const label of labels) {
    if (label) totals.set(label, (totals.get(label) ?? 0) + 1);
  }
  return labels.map((label) => {
    if (!label || totals.get(label) === 1) return;
    const ordinal = (seen.get(label) ?? 0) + 1;
    seen.set(label, ordinal);
    return ordinal;
  });
}
