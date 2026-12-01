import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Shell } from "@/components/griv/rebuild/Shell";
export const Route = createFileRoute("/workspace")({
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
});
