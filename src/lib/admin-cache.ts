import { revalidateTag } from "next/cache";

export function invalidateAdminCache() {
  try {
    revalidateTag("admin-data", "max");
  } catch {
    // ignore outside request context
  }
}
