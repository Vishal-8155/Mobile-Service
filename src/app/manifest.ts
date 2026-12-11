import type { MetadataRoute } from "next";
import { buildManifestForMode, getPortalMode } from "@/backend/lib/portal-mode";

export const dynamic = "force-dynamic";

export default function manifest(): MetadataRoute.Manifest {
  return buildManifestForMode(getPortalMode());
}
