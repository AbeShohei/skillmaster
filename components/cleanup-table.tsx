"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Row = {
  type: string;
  name: string;
  description: string | null;
  origin: string | null;
  model: string | null;
  use_count: number;
  last_used: number | null;
  auto_load_risk: number;
};

function fmtRel(ms: number | null): string {
  if (!ms) return "未使用";
  const diff = Date.now() - ms;
  const min = Math.floor(diff / 60000);
  if (min < 60) return `${min}分前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}時間前`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}日前`;
  const mon = Math.floor(day / 30);
  if (mon < 12) return `${mon}ヶ月前`;
  return `${Math.floor(day / 365)}年前`;
}

function fmtAbs(ms: number | null): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("ja-JP");
}

export function CleanupTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const key = (r: Row) => `${r.type}:${r.name}`;
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(key(r)));

  function toggle(r: Row) {
    setSelected((prev) => {
      const next = new Set(prev);
      const k = key(r);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(rows.map(key)));
  }

  async function archiveOne(r: Row) {
    if (!confirm(`「${r.name}」をアーカイブしますか？\n(${r.type}) 使用回数: ${r.use_count}`)) return;
    setBusy(key(r));
    setError(null);
    try {
      const res = await fetch("/api/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: r.type, name: r.name }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function archiveBulk() {
    if (selected.size === 0) return;
    if (!confirm(`${selected.size} 件をアーカイブしますか？`)) return;
    setBusy("bulk");
    setError(null);
    try {
      const items = rows.filter((r) => selected.has(key(r))).map((r) => ({ type: r.type, name: r.name }));
      const res = await fetch("/api/archive/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      setSelected(new Set());
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-3">
        <span className="text-xs text-subtle">{selected.size} 件選択中</span>
        <button
          type="button"
          disabled={selected.size === 0 || busy !== null || pending}
          onClick={archiveBulk}
          className="px-3 py-1.5 text-xs bg-accent/20 text-accent border border-accent/40 rounded-lg hover:bg-accent/30 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          選択をアーカイブ
        </button>
        {error && <span className="text-xs text-red-400 ml-2">⚠ {error}</span>}
      </div>
      <table className="w-full text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-subtle">
          <tr className="border-b border-border">
            <th className="w-8 px-3 py-2.5 text-left">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="accent-accent"
              />
            </th>
            <th className="text-left px-3 py-2.5 font-medium">名前</th>
            <th className="text-left px-3 py-2.5 font-medium">説明</th>
            <th className="text-right px-3 py-2.5 font-medium w-20">使用回数</th>
            <th className="text-right px-3 py-2.5 font-medium w-28">最終使用</th>
            <th className="text-right px-3 py-2.5 font-medium w-28">アクション</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-4 py-10 text-center text-sm text-subtle">
                該当なし
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const k = key(r);
              const isBusy = busy === k;
              return (
                <tr key={k} className="border-b border-border last:border-0 hover:bg-muted/30">
                  <td className="px-3 py-2.5 align-top">
                    <input
                      type="checkbox"
                      checked={selected.has(k)}
                      onChange={() => toggle(r)}
                      className="accent-accent mt-0.5"
                    />
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <Link
                      href={`/inventory/${r.type}/${encodeURIComponent(r.name)}`}
                      className="font-mono text-xs hover:underline"
                    >
                      {r.name}
                    </Link>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {r.origin && <span className="chip">{r.origin}</span>}
                      {r.model && <span className="chip">{r.model}</span>}
                      {r.auto_load_risk === 1 && r.use_count === 0 && (
                        <span
                          className="chip"
                          style={{ background: "rgba(251,191,36,0.15)", color: "#FBBF24", borderColor: "rgba(251,191,36,0.4)" }}
                          title="Skill は auto-load される可能性あり。削除前に description のトリガー条件を確認してください"
                        >
                          要検証
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-subtle align-top max-w-md">
                    <div className="line-clamp-2 leading-relaxed">{r.description ?? "—"}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums align-top">
                    {r.use_count}
                  </td>
                  <td
                    className="px-3 py-2.5 text-right text-xs text-subtle align-top"
                    title={fmtAbs(r.last_used)}
                  >
                    {fmtRel(r.last_used)}
                  </td>
                  <td className="px-3 py-2.5 text-right align-top">
                    <button
                      type="button"
                      disabled={isBusy || pending || busy === "bulk"}
                      onClick={() => archiveOne(r)}
                      className="px-2.5 py-1 text-xs border border-border rounded hover:border-accent hover:bg-muted disabled:opacity-30"
                    >
                      {isBusy ? "..." : "アーカイブ"}
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

type ArchiveRow = {
  id: number;
  type: string;
  name: string;
  archived_at: number;
  archive_path: string;
  use_count_at_archive: number | null;
  last_used_at_archive: number | null;
};

export function ArchiveList({ rows }: { rows: ArchiveRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function restore(id: number) {
    if (!confirm("元の場所に戻しますか？")) return;
    setBusy(id);
    setError(null);
    try {
      const res = await fetch("/api/archive/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function permaDelete(id: number, name: string) {
    if (!confirm(`「${name}」を完全削除します。元に戻せません。本当によいですか？`)) return;
    if (!confirm("もう一度確認: 完全削除を実行します。")) return;
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/archive/${id}`, { method: "DELETE" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "failed");
      startTransition(() => router.refresh());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-3">
        <h2 className="text-sm font-semibold">アーカイブ済み ({rows.length})</h2>
        {error && <span className="text-xs text-red-400 ml-2">⚠ {error}</span>}
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-sm text-subtle text-center">アーカイブはありません</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wide text-subtle">
            <tr className="border-b border-border">
              <th className="text-left px-4 py-2.5 font-medium">名前</th>
              <th className="text-left px-4 py-2.5 font-medium">タイプ</th>
              <th className="text-right px-4 py-2.5 font-medium">アーカイブ日時</th>
              <th className="text-right px-4 py-2.5 font-medium">使用回数</th>
              <th className="text-right px-4 py-2.5 font-medium">アクション</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-muted/30">
                <td className="px-4 py-2.5 font-mono text-xs">{r.name}</td>
                <td className="px-4 py-2.5">
                  <span className="chip">{r.type}</span>
                </td>
                <td className="px-4 py-2.5 text-right text-xs text-subtle">
                  {new Date(r.archived_at).toLocaleString("ja-JP")}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-xs text-subtle">
                  {r.use_count_at_archive ?? "—"}
                </td>
                <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => restore(r.id)}
                    className="px-2.5 py-1 text-xs border border-border rounded hover:border-accent hover:bg-muted disabled:opacity-30"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => permaDelete(r.id, r.name)}
                    className="px-2.5 py-1 text-xs border border-red-500/40 text-red-400 rounded hover:bg-red-500/10 disabled:opacity-30"
                  >
                    完全削除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
