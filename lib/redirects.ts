/**
 * Only ever redirect to our own admin pages.
 *
 * The login page takes a `next` parameter from the URL. Passing it through
 * unchecked would make the sign-in page an open redirect: a link to
 * /admin/login?next=https://evil.example would bounce a freshly authenticated
 * admin straight off-site.
 */
const DEFAULT_DESTINATION = "/admin";

export function safeAdminRedirect(next: string | undefined | null): string {
  if (!next) return DEFAULT_DESTINATION;

  // Must be a site-relative path. "//evil.example" is protocol-relative and
  // would leave the site, so a second leading slash is rejected too.
  if (!next.startsWith("/") || next.startsWith("//")) {
    return DEFAULT_DESTINATION;
  }

  // Backslashes are treated as slashes by some browsers when resolving URLs.
  if (next.includes("\\")) return DEFAULT_DESTINATION;

  if (next !== "/admin" && !next.startsWith("/admin/")) {
    return DEFAULT_DESTINATION;
  }

  return next;
}
