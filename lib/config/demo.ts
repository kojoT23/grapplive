// Testing shortcuts (ROADMAP.md §16 phase 7-B15). OFF unless the build is made with
// NEXT_PUBLIC_DEMO_TOOLS=true, so a normal deployment has nothing to switch on. They exist
// because a rider cannot see the rest of the rider app until staff approve their ID, which
// is awkward when one person is testing alone on a phone.
export const DEMO_TOOLS = process.env.NEXT_PUBLIC_DEMO_TOOLS === "true";

// Written as `decidedBy` on an ID record approved by the shortcut, so it can never be mistaken
// for a real staff decision.
export const DEMO_APPROVER = "demo-shortcut";
