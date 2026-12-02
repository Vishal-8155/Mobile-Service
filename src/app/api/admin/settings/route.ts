import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { getBusinessSettings } from "@/lib/settings";
import { getIntegrationStatuses } from "@/lib/integrations";
import { logActivity } from "@/lib/activity";
import { invalidateSettingsCache } from "@/lib/storefront-cache";

export async function GET() {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_SETTINGS);
  if (errorResponse || !user) return errorResponse!;

  const settings = await getBusinessSettings();
  return NextResponse.json({
    settings,
    integrations: getIntegrationStatuses(),
  });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requirePermission(PERMISSIONS.MANAGE_SETTINGS);
  if (errorResponse || !user) return errorResponse!;

  const body = await req.json();
  await getBusinessSettings();

  const updated = await prisma.businessSetting.update({
    where: { id: "default" },
    data: {
      ...(body.businessName !== undefined && { businessName: body.businessName }),
      ...(body.tagline !== undefined && { tagline: body.tagline }),
      ...(body.logoUrl !== undefined && { logoUrl: body.logoUrl || null }),
      ...(body.faviconUrl !== undefined && { faviconUrl: body.faviconUrl || null }),
      ...(body.contactPhone !== undefined && { contactPhone: body.contactPhone }),
      ...(body.whatsappNumber !== undefined && { whatsappNumber: body.whatsappNumber }),
      ...(body.supportEmail !== undefined && { supportEmail: body.supportEmail }),
      ...(body.address !== undefined && { address: body.address }),
      ...(body.city !== undefined && { city: body.city }),
      ...(body.state !== undefined && { state: body.state }),
      ...(body.pincode !== undefined && { pincode: body.pincode }),
      ...(body.gstNumber !== undefined && { gstNumber: body.gstNumber || null }),
      ...(body.socialLinks !== undefined && { socialLinks: body.socialLinks }),
      ...(body.announcementText !== undefined && { announcementText: body.announcementText }),
      ...(body.announcementActive !== undefined && {
        announcementActive: Boolean(body.announcementActive),
      }),
      ...(body.heroTitle !== undefined && { heroTitle: body.heroTitle }),
      ...(body.heroSubtitle !== undefined && { heroSubtitle: body.heroSubtitle }),
      ...(body.heroBadge !== undefined && { heroBadge: body.heroBadge }),
      ...(body.heroImageUrl !== undefined && { heroImageUrl: body.heroImageUrl || null }),
      ...(body.shippingFee !== undefined && { shippingFee: Number(body.shippingFee) }),
      ...(body.freeShippingAbove !== undefined && {
        freeShippingAbove: Number(body.freeShippingAbove),
      }),
      ...(body.codEnabled !== undefined && { codEnabled: Boolean(body.codEnabled) }),
      ...(body.codFee !== undefined && { codFee: Number(body.codFee) }),
      ...(Array.isArray(body.featuredBrandSlugs) && {
        featuredBrandSlugs: body.featuredBrandSlugs,
      }),
      ...(body.returnPolicyText !== undefined && { returnPolicyText: body.returnPolicyText }),
      ...(body.warrantyPolicyText !== undefined && {
        warrantyPolicyText: body.warrantyPolicyText,
      }),
      ...(body.termsText !== undefined && { termsText: body.termsText }),
      ...(body.privacyPolicyText !== undefined && { privacyPolicyText: body.privacyPolicyText }),
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    actorRole: user.roleDisplayName ?? user.accountType,
    action: "SETTINGS_UPDATED",
    entityType: "SETTINGS",
    entityId: "default",
    summary: `Updated website & business settings`,
  });

  invalidateSettingsCache();
  return NextResponse.json({ settings: updated });
}
