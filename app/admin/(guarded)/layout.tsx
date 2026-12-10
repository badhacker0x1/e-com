import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdmin } from "@/lib/auth";

/**
 * The shell is prerendered; the identity check streams in.
 *
 * getAdmin() reads cookies, which Cache Components will not allow outside a
 * Suspense boundary — without this split the whole admin area fails to build.
 */
export default function GuardedAdminLayout({
  children,
}: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();

  // proxy.ts already turns anonymous visitors away, but it runs before the
  // request reaches this code and is a convenience, not the boundary. This
  // check, against the database, is the boundary.
  if (!admin) redirect("/admin/login");

  return <AdminShell adminName={admin.name}>{children}</AdminShell>;
}

function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-ivory" aria-hidden="true">
      <div className="h-[4.25rem] border-b border-hairline bg-cream" />
      <div className="mx-auto max-w-[1400px] px-gutter py-10">
        <div className="h-10 w-64 max-w-full animate-pulse bg-sand" />
      </div>
    </div>
  );
}
