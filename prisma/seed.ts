import { PrismaClient, AccountType, ProductCondition, ProductStatus, SubscriptionStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { subscriptionExpiry } from "../src/lib/time";
import { getSeedPhoneImages } from "../src/lib/phone-images";

const prisma = new PrismaClient();

const BRANDS = [
  { name: "Apple", slug: "apple", sortOrder: 1 },
  { name: "Samsung", slug: "samsung", sortOrder: 2 },
  { name: "OnePlus", slug: "oneplus", sortOrder: 3 },
  { name: "Google Pixel", slug: "google-pixel", sortOrder: 4 },
  { name: "Xiaomi", slug: "xiaomi", sortOrder: 5 },
  { name: "Vivo", slug: "vivo", sortOrder: 6 },
  { name: "Oppo", slug: "oppo", sortOrder: 7 },
  { name: "Realme", slug: "realme", sortOrder: 8 },
  { name: "Motorola", slug: "motorola", sortOrder: 9 },
];

const SHOP_OWNERS = [
  {
    username: "verma",
    name: "Rajesh Verma",
    shopName: "Verma Mobile Hub",
    phone: "9810001001",
  },
  {
    username: "nair",
    name: "Arjun Nair",
    shopName: "Nair Phone Store",
    phone: "9810001002",
  },
  {
    username: "singh",
    name: "Harpreet Singh",
    shopName: "Singh Refurbished",
    phone: "9810001003",
  },
];

interface SeedProduct {
  slug: string;
  sellerUsername: string;
  brandSlug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  price: number;
  condition: ProductCondition;
  description: string;
  specifications: string;
}

const PRODUCTS: SeedProduct[] = [
  {
    slug: "apple-iphone-15-pro-256gb-natural-titanium",
    sellerUsername: "verma",
    brandSlug: "apple",
    title: "Apple iPhone 15 Pro",
    modelName: "A3102 (Natural Titanium)",
    ram: "8GB",
    storage: "256GB",
    price: 78500,
    condition: ProductCondition.LIKE_NEW,
    description:
      "Mint condition iPhone 15 Pro with original display, Face ID working, battery health 96%, and zero repairs.",
    specifications: "Display: 6.1\" Super Retina XDR 120Hz\nChip: Apple A17 Pro\nCamera: 48MP Triple\nBattery: 96% Health",
  },
  {
    slug: "samsung-galaxy-s24-ultra-512gb-gray",
    sellerUsername: "nair",
    brandSlug: "samsung",
    title: "Samsung Galaxy S24 Ultra",
    modelName: "SM-S928B (Titanium Gray)",
    ram: "12GB",
    storage: "512GB",
    price: 84000,
    condition: ProductCondition.LIKE_NEW,
    description:
      "Flagship Galaxy S24 Ultra with S-Pen, 200MP quad camera, and clean AMOLED screen. Box and cable included.",
    specifications: "Display: 6.8\" QHD+ Dynamic AMOLED 2X\nChip: Snapdragon 8 Gen 3\nCamera: 200MP Quad\nS-Pen: Included",
  },
  {
    slug: "oneplus-12-256gb-flowy-emerald",
    sellerUsername: "singh",
    brandSlug: "oneplus",
    title: "OnePlus 12 5G",
    modelName: "CPH2573 (Flowy Emerald)",
    ram: "12GB",
    storage: "256GB",
    price: 45500,
    condition: ProductCondition.EXCELLENT,
    description:
      "Hasselblad camera edition OnePlus 12 with 100W SuperVOOC support and spotless frame.",
    specifications: "Display: 6.82\" 2K LTPO AMOLED\nChip: Snapdragon 8 Gen 3\nBattery: 5400mAh",
  },
  {
    slug: "google-pixel-8-pro-128gb-obsidian",
    sellerUsername: "verma",
    brandSlug: "google-pixel",
    title: "Google Pixel 8 Pro",
    modelName: "GC3VE (Obsidian)",
    ram: "12GB",
    storage: "128GB",
    price: 52000,
    condition: ProductCondition.EXCELLENT,
    description:
      "Clean Pixel 8 Pro unlocked for all Indian 5G bands. Tested cameras, speakers, and display.",
    specifications: "Display: 6.7\" Super Actua LTPO\nChip: Google Tensor G3\nCamera: 50MP + 48MP + 48MP",
  },
  {
    slug: "xiaomi-14-512gb-jade-green",
    sellerUsername: "nair",
    brandSlug: "xiaomi",
    title: "Xiaomi 14 Leica",
    modelName: "23127PN0CG (Jade Green)",
    ram: "12GB",
    storage: "512GB",
    price: 43000,
    condition: ProductCondition.EXCELLENT,
    description:
      "Compact flagship with Leica Summilux lens and crisp 1.5K LTPO OLED display.",
    specifications: "Display: 6.36\" 1.5K AMOLED 120Hz\nChip: Snapdragon 8 Gen 3\nCamera: 50MP Leica Triple",
  },
  {
    slug: "vivo-x100-256gb-asteroid-black",
    sellerUsername: "singh",
    brandSlug: "vivo",
    title: "Vivo X100 5G",
    modelName: "V2308 (Asteroid Black)",
    ram: "12GB",
    storage: "256GB",
    price: 41500,
    condition: ProductCondition.GOOD,
    description:
      "ZEISS portrait flagship in good condition with minor micro-wear on back glass. All sensors verified.",
    specifications: "Display: 6.78\" 120Hz AMOLED\nChip: Dimensity 9300\nCamera: 50MP ZEISS Triple",
  },
  {
    slug: "oppo-reno-11-pro-256gb-pearl-white",
    sellerUsername: "verma",
    brandSlug: "oppo",
    title: "Oppo Reno 11 Pro 5G",
    modelName: "CPH2607 (Pearl White)",
    ram: "12GB",
    storage: "256GB",
    price: 26500,
    condition: ProductCondition.GOOD,
    description:
      "Slim portrait smartphone with 32MP telephoto lens and fast 80W charging.",
    specifications: "Display: 6.7\" Curved AMOLED\nChip: Dimensity 8200\nCharging: 80W SuperVOOC",
  },
  {
    slug: "realme-gt-6-256gb-fluid-silver",
    sellerUsername: "nair",
    brandSlug: "realme",
    title: "Realme GT 6 5G",
    modelName: "RMX3851 (Fluid Silver)",
    ram: "12GB",
    storage: "256GB",
    price: 28900,
    condition: ProductCondition.EXCELLENT,
    description:
      "High-brightness 6000-nit display gaming phone in excellent condition, battery tested at 98%.",
    specifications: "Display: 6.78\" 8T LTPO AMOLED\nChip: Snapdragon 8s Gen 3\nBattery: 5500mAh",
  },
  {
    slug: "motorola-edge-50-pro-256gb-luxe-lavender",
    sellerUsername: "singh",
    brandSlug: "motorola",
    title: "Motorola Edge 50 Pro",
    modelName: "XT2403-2 (Luxe Lavender)",
    ram: "12GB",
    storage: "256GB",
    price: 21500,
    condition: ProductCondition.FAIR,
    description:
      "Clean stock Android device with vegan leather back. Light frame scuffs, 100% functional.",
    specifications: "Display: 6.7\" 144Hz pOLED\nChip: Snapdragon 7 Gen 3\nCharging: 125W TurboPower",
  },
];

async function main() {
  console.log("Seeding TRADe database...");

  const subhamHash = await bcrypt.hash("Subham@83019", 12);
  const vishalHash = await bcrypt.hash("Vishal@83019", 12);
  const adminHash = await bcrypt.hash("Admin@12345", 12);

  await prisma.user.deleteMany({
    where: { username: { in: ["subham", "vishal"] } },
  });

  const ownerAccounts = [
    {
      username: "subham7571",
      name: "Subham",
      shopName: "TRADe Owner",
      passwordHash: subhamHash,
    },
    {
      username: "vishal8155",
      name: "Vishal",
      shopName: "TRADe Owner",
      passwordHash: vishalHash,
    },
  ];

  for (const owner of ownerAccounts) {
    await prisma.user.upsert({
      where: { username: owner.username },
      update: {
        name: owner.name,
        shopName: owner.shopName,
        accountType: AccountType.OWNER,
        isActive: true,
        passwordHash: owner.passwordHash,
      },
      create: {
        username: owner.username,
        name: owner.name,
        shopName: owner.shopName,
        accountType: AccountType.OWNER,
        isActive: true,
        passwordHash: owner.passwordHash,
      },
    });
  }

  await prisma.user.upsert({
    where: { username: "superadmin" },
    update: {
      name: "Operations Super Admin",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: adminHash,
    },
    create: {
      username: "superadmin",
      name: "Operations Super Admin",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: adminHash,
    },
  });

  const shopHash = await bcrypt.hash("Shop@12345", 12);
  const now = new Date();
  const expiry = subscriptionExpiry(now, 30);
  const sellerMap = new Map<string, string>();

  for (const s of SHOP_OWNERS) {
    const user = await prisma.user.upsert({
      where: { username: s.username },
      update: {
        name: s.name,
        shopName: s.shopName,
        phone: s.phone,
        accountType: AccountType.USER,
        isActive: true,
        passwordHash: shopHash,
      },
      create: {
        username: s.username,
        name: s.name,
        shopName: s.shopName,
        phone: s.phone,
        accountType: AccountType.USER,
        isActive: true,
        passwordHash: shopHash,
      },
    });

    const existingSub = await prisma.subscription.findUnique({
      where: { userId: user.id },
    });

    if (!existingSub) {
      await prisma.subscription.create({
        data: {
          userId: user.id,
          amount: 1999,
          startDate: now,
          expiryDate: expiry,
          status: SubscriptionStatus.ACTIVE,
          renewals: {
            create: {
              amount: 1999,
              startDate: now,
              expiryDate: expiry,
              note: "Initial seeded 30-day subscription",
            },
          },
        },
      });
    } else {
      await prisma.subscription.update({
        where: { userId: user.id },
        data: {
          amount: 1999,
          startDate: now,
          expiryDate: expiry,
          status: SubscriptionStatus.ACTIVE,
        },
      });
    }

    sellerMap.set(s.username, user.id);
  }

  const brandMap = new Map<string, string>();
  for (const b of BRANDS) {
    const brand = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, sortOrder: b.sortOrder },
      create: b,
    });
    brandMap.set(b.slug, brand.id);
  }

  for (const p of PRODUCTS) {
    const sellerId = sellerMap.get(p.sellerUsername)!;
    const brandId = brandMap.get(p.brandSlug)!;

    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        sellerId,
        brandId,
        title: p.title,
        modelName: p.modelName,
        ram: p.ram,
        storage: p.storage,
        price: p.price,
        condition: p.condition,
        description: p.description,
        specifications: p.specifications,
        status: ProductStatus.PUBLISHED,
      },
      create: {
        slug: p.slug,
        sellerId,
        brandId,
        title: p.title,
        modelName: p.modelName,
        ram: p.ram,
        storage: p.storage,
        price: p.price,
        condition: p.condition,
        description: p.description,
        specifications: p.specifications,
        status: ProductStatus.PUBLISHED,
      },
    });

    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    const phoneImages = getSeedPhoneImages(p.slug);
    await prisma.productImage.createMany({
      data: phoneImages.map((url, idx) => ({
        productId: product.id,
        url,
        sortOrder: idx,
      })),
    });
  }

  console.log("TRADe seed completed successfully.");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
