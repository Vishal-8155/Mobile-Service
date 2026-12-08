import type { PrismaClient, ProductCondition } from "@prisma/client";

export interface RealDeviceSeed {
  slug: string;
  brandName: string;
  brandSlug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  networkType: "4G" | "5G";
  price: number;
  condition: ProductCondition;
  description: string;
  images: string[];
}

export const REAL_DEVICES: RealDeviceSeed[] = [
  {
    slug: "samsung-galaxy-a12-4gb-128gb-black",
    brandName: "Samsung",
    brandSlug: "samsung",
    title: "Samsung Galaxy A12",
    modelName: "SM-A125F (Black)",
    ram: "4GB",
    storage: "128GB",
    networkType: "4G",
    price: 5500,
    condition: "GOOD",
    description:
      "Display: 6.5-inch HD+ PLS TFT Infinity-V (720 x 1600) | Processor: MediaTek Helio P35 Octa-Core | Camera: 48MP + 5MP Ultra-Wide + 2MP Macro + 2MP Depth Rear, 8MP Front | Battery: 5,000mAh with 15W USB Type-C Fast Charging | Security: Side-mounted Fingerprint Scanner | Expandable Storage up to 1TB.",
    images: [
      "/uploads/real-devices/d1/06.jpeg",
      "/uploads/real-devices/d1/01.jpeg",
      "/uploads/real-devices/d1/02.jpeg",
      "/uploads/real-devices/d1/03.jpeg",
      "/uploads/real-devices/d1/04.jpeg",
      "/uploads/real-devices/d1/05.jpeg",
      "/uploads/real-devices/d1/07.jpeg",
    ],
  },
  {
    slug: "vivo-y200-5g-8gb-256gb-dark-purple",
    brandName: "Vivo",
    brandSlug: "vivo",
    title: "Vivo Y200 5G",
    modelName: "V2307 (Aura Light)",
    ram: "8GB",
    storage: "256GB",
    networkType: "5G",
    price: 18000,
    condition: "EXCELLENT",
    description:
      "Display: 6.67-inch FHD+ AMOLED 120Hz | Processor: Qualcomm Snapdragon 4 Gen 1 5G | Camera: 64MP OIS Main + 2MP Depth with Smart Aura Light, 16MP Front | Battery: 4,800mAh with 44W FlashCharge | Features: In-Display Fingerprint, IR Blaster, Dual 5G SIM.",
    images: [
      "/uploads/real-devices/d2/01.jpeg",
      "/uploads/real-devices/d2/02.jpeg",
      "/uploads/real-devices/d2/03.jpeg",
      "/uploads/real-devices/d2/04.jpeg",
      "/uploads/real-devices/d2/05.jpeg",
      "/uploads/real-devices/d2/06.jpeg",
    ],
  },
  {
    slug: "samsung-galaxy-f15-5g-6gb-128gb-jazzy-green",
    brandName: "Samsung",
    brandSlug: "samsung",
    title: "Samsung Galaxy F15 5G",
    modelName: "SM-E156B (Jazzy Green)",
    ram: "6GB",
    storage: "128GB",
    networkType: "5G",
    price: 12500,
    condition: "EXCELLENT",
    description:
      "Display: 6.5-inch FHD+ Super AMOLED 90Hz | Processor: MediaTek Dimensity 6100+ (6nm) | Camera: 50MP Main + 5MP Ultra-Wide + 2MP Macro Rear, 13MP Front | Battery: 6,000mAh with 25W Fast Charging Support | Design: Prism Light Green with Key Island & Side Fingerprint.",
    images: [
      "/uploads/real-devices/d3/02.jpeg",
      "/uploads/real-devices/d3/01.jpeg",
      "/uploads/real-devices/d3/03.jpeg",
      "/uploads/real-devices/d3/04.jpeg",
      "/uploads/real-devices/d3/05.jpeg",
      "/uploads/real-devices/d3/06.jpeg",
      "/uploads/real-devices/d3/07.jpeg",
    ],
  },
];

export async function replaceCatalogWithRealDevices(
  prisma: PrismaClient,
  sellerId: string
) {
  await prisma.$transaction(
    async (tx) => {
      // Remove all previous fake/demo orders & mobile listings
      await tx.otpVerification.deleteMany({});
      await tx.orderEvent.deleteMany({});
      await tx.order.deleteMany({});
      await tx.productImage.deleteMany({});
      await tx.product.deleteMany({});

      for (const dev of REAL_DEVICES) {
        const brand = await tx.brand.upsert({
          where: { slug: dev.brandSlug },
          update: { name: dev.brandName },
          create: { name: dev.brandName, slug: dev.brandSlug, sortOrder: 1 },
        });

        await tx.product.create({
          data: {
            slug: dev.slug,
            sellerId,
            brandId: brand.id,
            title: dev.title,
            modelName: dev.modelName,
            ram: dev.ram,
            storage: dev.storage,
            networkType: dev.networkType,
            price: dev.price,
            condition: dev.condition,
            description: dev.description,
            status: "PUBLISHED",
            images: {
              create: dev.images.map((url, idx) => ({ url, sortOrder: idx })),
            },
          },
        });
      }
    },
    { maxWait: 10000, timeout: 30000 }
  );

  return prisma.product.findMany({
    orderBy: { price: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      ram: true,
      storage: true,
      networkType: true,
      price: true,
      _count: { select: { images: true } },
    },
  });
}
