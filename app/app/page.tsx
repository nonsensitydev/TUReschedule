import { getAssetManifest } from "@/lib/assets";
import ScheduleClient from "./schedule-client";

export const dynamic = "force-static";

export default function AppPage() {
  const manifest = getAssetManifest();
  return <ScheduleClient manifest={manifest} />;
}
