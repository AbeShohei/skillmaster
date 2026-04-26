export const fmt = {
  num: (n: number | null | undefined) => (n == null ? "—" : new Intl.NumberFormat("en-US").format(n)),
  usd: (n: number | null | undefined) =>
    n == null ? "—" : `$${n < 0.01 && n > 0 ? n.toFixed(4) : n.toFixed(2)}`,
  ts: (ms: number | null | undefined) => {
    if (!ms) return "—";
    return new Date(ms).toLocaleString("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  },
  date: (ms: number | null | undefined) => {
    if (!ms) return "—";
    return new Date(ms).toLocaleDateString("ja-JP");
  },
  rel: (ms: number | null | undefined) => {
    if (!ms) return "—";
    const diff = Date.now() - ms;
    const min = Math.floor(diff / 60000);
    if (min < 1) return "たった今";
    if (min < 60) return `${min}分前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}時間前`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day}日前`;
    return new Date(ms).toLocaleDateString("ja-JP");
  },
};
