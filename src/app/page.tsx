import { Dashboard } from "@/components/dashboard";
import { getDashboard } from "@/server/services/dashboard-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const payload = await getDashboard(new Date());

  return (
    <main>
      <Dashboard initialPayload={payload} />
    </main>
  );
}
