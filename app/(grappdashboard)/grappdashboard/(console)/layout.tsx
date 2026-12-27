import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

// Every staff screen except the sign-in sits inside the shell, which checks the staff permission.
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
