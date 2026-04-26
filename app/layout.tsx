import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SkillMaster — Claude Code Dashboard",
  description: "Local dashboard for Claude Code skills, agents, projects and usage trends",
};

const NAV: { href: string; label: string; icon: string }[] = [
  { href: "/", label: "Overview", icon: "▦" },
  { href: "/inventory", label: "Inventory", icon: "◇" },
  { href: "/projects", label: "Projects", icon: "▤" },
  { href: "/trends", label: "Trends", icon: "↗" },
  { href: "/costs", label: "Costs", icon: "$" },
  { href: "/logs", label: "Logs", icon: "≡" },
  { href: "/cleanup", label: "Cleanup", icon: "✕" },
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" className="dark">
      <body className="min-h-screen">
        <div className="flex min-h-screen">
          <aside className="w-60 shrink-0 border-r border-border p-5 sticky top-0 h-screen">
            <div className="mb-8">
              <div className="text-lg font-semibold tracking-tight">SkillMaster</div>
              <div className="text-[11px] text-subtle mt-0.5">Claude Code dashboard</div>
            </div>
            <nav className="flex flex-col gap-0.5">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm hover:bg-muted transition-colors"
                >
                  <span className="text-subtle w-4 inline-block text-center">{n.icon}</span>
                  <span>{n.label}</span>
                </Link>
              ))}
            </nav>
            <div className="mt-8 text-[10px] text-subtle leading-snug">
              <div className="mb-2 font-mono">~/.claude</div>
              <p>すべてローカル動作。外部送信はゼロ。</p>
            </div>
          </aside>
          <main className="flex-1 min-w-0 px-8 py-7">{children}</main>
        </div>
      </body>
    </html>
  );
}
