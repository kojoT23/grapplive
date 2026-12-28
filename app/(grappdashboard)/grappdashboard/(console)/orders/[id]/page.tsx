import { OrderScreen } from "@/components/dashboard/OrderScreen";

export default async function Page({ params }: PageProps<"/grappdashboard/orders/[id]">) {
  const { id } = await params;
  return <OrderScreen groupId={decodeURIComponent(id)} />;
}
