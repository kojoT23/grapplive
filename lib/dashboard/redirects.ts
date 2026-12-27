// The staff screens used to live under /grappstore. Old bookmarks and links keep working until the
// backend arrives (temporary redirects, so they can change). Used by next.config.ts.
export const LEGACY_STAFF_REDIRECTS = [
  { source: "/grappstore/ops", destination: "/grappdashboard", permanent: false },
  { source: "/grappstore/ops/notifications", destination: "/grappdashboard/notifications", permanent: false },
  { source: "/grappstore/staff-access", destination: "/grappdashboard/sign-in", permanent: false },
];
