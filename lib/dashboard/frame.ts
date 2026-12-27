// GrappDashboard is staff-only and full width. Every other screen sits in the phone-width column.
export function isDashboardPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === "/grappdashboard" || pathname.startsWith("/grappdashboard/");
}
