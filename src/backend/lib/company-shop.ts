import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/backend/lib/prisma";
import { hashPassword } from "@/backend/lib/auth";

export const COMPANY_SHOP_USERNAME = "trade_company_shop";
export const COMPANY_SHOP_DEFAULT_NAME = "TRADe Company Store";

/**
 * Ensures the dedicated shared Company Store user record exists in PostgreSQL.
 * All Admins & Super Admins manage this single Company Shop identity so listings
 * appear in the main Marketplace without colliding with personal Admin IDs, and
 * any Company Shop order has a real Seller address, phone, Google Maps pin, and
 * Pickup OTP for Delivery Partners.
 */
export async function ensureCompanyShopUser() {
  const existing = await prisma.user.findUnique({
    where: { username: COMPANY_SHOP_USERNAME },
    select: {
      id: true,
      name: true,
      shopName: true,
      username: true,
      phone: true,
      address: true,
      googleMapsUrl: true,
      latitude: true,
      longitude: true,
      isActive: true,
    },
  });

  if (existing) {
    return existing;
  }

  const randomPassword = crypto.randomBytes(32).toString("hex");
  const passwordHash = await hashPassword(randomPassword);
  const now = new Date();
  const expiryDate = new Date("2036-12-31T23:59:59.000Z");

  return prisma.user.create({
    data: {
      name: COMPANY_SHOP_DEFAULT_NAME,
      shopName: COMPANY_SHOP_DEFAULT_NAME,
      username: COMPANY_SHOP_USERNAME,
      passwordHash,
      accountType: "USER",
      isActive: true,
      acceptedTermsAt: now,
      subscription: {
        create: {
          amount: 0,
          startDate: now,
          expiryDate,
          status: "ACTIVE",
        },
      },
    },
    select: {
      id: true,
      name: true,
      shopName: true,
      username: true,
      phone: true,
      address: true,
      googleMapsUrl: true,
      latitude: true,
      longitude: true,
      isActive: true,
    },
  });
}

/**
 * Matches all products owned by the dedicated Company Shop user as well as any
 * legacy listings previously created directly by OWNER / SUPER_ADMIN accounts.
 */
export function getCompanyShopSellerFilter(
  companyShopUserId: string
): Prisma.ProductWhereInput {
  return {
    OR: [
      { sellerId: companyShopUserId },
      { seller: { accountType: { in: ["OWNER", "SUPER_ADMIN"] } } },
    ],
  };
}

/**
 * Matches all orders where the seller is either the dedicated Company Shop user
 * or an OWNER / SUPER_ADMIN account.
 */
export function getCompanyShopOrderFilter(
  companyShopUserId: string
): Prisma.OrderWhereInput {
  return {
    OR: [
      { sellerId: companyShopUserId },
      { seller: { accountType: { in: ["OWNER", "SUPER_ADMIN"] } } },
    ],
  };
}
