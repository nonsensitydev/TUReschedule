import { getAssetManifest } from "@/lib/assets";
import ScheduleClient from "./app/schedule-client";

export const dynamic = "force-static";

export default function HomePage() {
  const manifest = getAssetManifest();
  return <ScheduleClient manifest={manifest} />;
}
