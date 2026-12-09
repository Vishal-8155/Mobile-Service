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
    slug: "vivo-y31-pro-5g-8gb-256gb-mocha-brown",
    brandName: "Vivo",
    brandSlug: "vivo",
    title: "Vivo Y31 Pro 5G",
    modelName: "Y31 Pro 5G (Mocha Brown)",
    ram: "8GB",
    storage: "256GB",
    networkType: "5G",
    price: 18000,
    condition: "EXCELLENT",
    description:
      "Display: 6.72-inch FHD+ 120Hz (1050 nits) | Processor: MediaTek Dimensity 7300 (4nm) 5G | Camera: 50MP Main + 2MP Depth with Aura Light (4K Video), 8MP Front | Battery: 6,500mAh with 44W FlashCharge (USB-C) | Features: Side-mounted Fingerprint, Bluetooth 5.4, Dual 5G SIM, Android 15 (Funtouch OS 15).",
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
  {
    slug: "samsung-galaxy-z-flip-4-5g-8gb-128gb-pink-gold",
    brandName: "Samsung",
    brandSlug: "samsung",
    title: "Samsung Galaxy Z Flip 4 5G",
    modelName: "SM-F721B (Pink Gold)",
    ram: "8GB",
    storage: "128GB",
    networkType: "5G",
    price: 16000,
    condition: "EXCELLENT",
    description:
      "Main Display: 6.7-inch FHD+ Dynamic AMOLED 2X 120Hz Infinity Flex | Cover Display: 1.9-inch Super AMOLED | Processor: Qualcomm Snapdragon 8+ Gen 1 (4nm) | Camera: 12MP OIS Wide + 12MP Ultra-Wide Rear, 10MP Front | Battery: 3,700mAh with 25W Fast Wired & Wireless Charging | Build: Armor Aluminum, Gorilla Glass Victus+, IPX8 Water Resistant, Side Fingerprint.",
    images: [
      "/uploads/real-devices/d4/01.jpeg",
      "/uploads/real-devices/d4/02.jpeg",
      "/uploads/real-devices/d4/03.jpeg",
      "/uploads/real-devices/d4/04.jpeg",
      "/uploads/real-devices/d4/05.jpeg",
      "/uploads/real-devices/d4/06.jpeg",
      "/uploads/real-devices/d4/07.jpeg",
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
