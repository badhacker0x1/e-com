import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/LoginForm";
import { BRAND } from "@/lib/brand";
import { safeAdminRedirect } from "@/lib/redirects";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage({
  searchParams,
}: PageProps<"/admin/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-gutter">
      <div className="w-full max-w-sm">
        <p className="eyebrow text-center">{BRAND.name}</p>
        <h1 className="mt-3 text-center font-display text-title font-light">
          Store admin
        </h1>

        <Suspense fallback={<FormSkeleton />}>
          <LoginFormWithRedirect searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function LoginFormWithRedirect({
  searchParams,
}: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { next } = await searchParams;
  const target = Array.isArray(next) ? next[0] : next;

  return <LoginForm redirectTo={safeAdminRedirect(target)} />;
}

function FormSkeleton() {
  return (
    <div className="mt-8 space-y-5" aria-hidden="true">
      <div className="h-[4.3rem] animate-pulse bg-sand" />
      <div className="h-[4.3rem] animate-pulse bg-sand" />
      <div className="h-[3.3rem] animate-pulse bg-sand" />
    </div>
  );
}
