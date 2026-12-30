export function addSnapshot(saved, snapshot) {
  const { checked, events, feeds } = snapshot;
  const day = Math.floor(checked / 86400000);
  const counts = { checked };
  for (const name of ["USGS", "GDACS"]) {
    counts[name] =
      feeds.find((f) => f.name === name)?.status === "ok"
        ? events.filter((e) => !e.stale && e.source === name).length
        : null;
  }
  if (counts.USGS === null && counts.GDACS === null) return saved;
  return [
    counts,
    ...saved.filter(
      (row) =>
        Math.floor(row.checked / 86400000) < day &&
        row.checked > checked - 30 * 86400000,
    ),
  ].slice(0, 30);
}
