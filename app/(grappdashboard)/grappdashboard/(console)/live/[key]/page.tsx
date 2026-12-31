import { LiveOrderPage } from "@/components/dashboard/LiveOrders";

export default async function Page({ params }: PageProps<"/grappdashboard/live/[key]">) {
  const { key } = await params;
  return <LiveOrderPage orderKey={decodeURIComponent(key)} />;
}
