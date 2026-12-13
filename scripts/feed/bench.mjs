// Drift check: do the benchmark numbers still appear in the upstream README?

export const UA = "BrownJesus69-profile-feed";

export function collectExpectations(bench) {
  const out = [];
  for (const item of [...(bench.groups ?? []), ...(bench.caveats ?? [])]) {
    if (typeof item.expect === "string" && item.expect) out.push(item.expect);
  }
  return out;
}

export async function verifyBench(bench, fetchImpl = fetch, now = new Date()) {
  const checkedAt = new Date(now).toISOString();
  let text;
  try {
    const res = await fetchImpl(bench.source.raw, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = await res.text();
  } catch {
    return { ok: null, fetched: false, checkedAt, missing: [] };
  }
  const missing = collectExpectations(bench).filter((s) => !text.includes(s));
  return { ok: missing.length === 0, fetched: true, checkedAt, missing };
}
