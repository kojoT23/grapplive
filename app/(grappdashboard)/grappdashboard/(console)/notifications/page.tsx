"use client";

import { useNow } from "@/lib/hooks/useNow";
import { STAFF_RECIPIENT } from "@/lib/mock-data/notifications";
import { NotificationsList } from "@/components/notifications/NotificationsList";
import { DASHBOARD_HOME } from "@/lib/dashboard/nav";

// GRAPPlive staff's shared inbox: new GrappStore orders, cash disputes and anything else that
// needs support.
export default function StaffNotificationsPage() {
  const now = useNow();
  return <NotificationsList recipient={STAFF_RECIPIENT} title="Staff notifications" backHref={DASHBOARD_HOME} nowMs={now} />;
}
