import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

/**
 * Deliberately does no auth: /admin/login lives under this path too, and
 * guarding here would redirect the login page to itself forever. The guard is
 * in (guarded)/layout.tsx, which wraps every admin page except login.
 */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
