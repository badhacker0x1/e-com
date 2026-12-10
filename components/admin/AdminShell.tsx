"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BRAND } from "@/lib/brand";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
] as const;

type AdminShellProps = {
  adminName: string;
  children: React.ReactNode;
};

export function AdminShell({ adminName, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-ivory">
      <header className="border-b border-hairline bg-cream">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-8 gap-y-3 px-gutter py-4">
          <Link href="/admin" className="font-display text-xl">
            {BRAND.name}
            <span className="ml-2 text-xs uppercase tracking-[0.18em] text-ink-faint">
              Admin
            </span>
          </Link>

          <nav aria-label="Admin sections" className="flex gap-6">
            {NAV.map((item) => {
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`text-sm transition-colors duration-[160ms] ${
                    isActive
                      ? "text-ink underline decoration-clay underline-offset-[6px]"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-4 text-sm">
            <span className="text-ink-faint">{adminName}</span>
            <button
              type="button"
              onClick={signOut}
              className="underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-gutter py-10">{children}</main>
    </div>
  );
}
