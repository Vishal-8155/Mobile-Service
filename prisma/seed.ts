import { PrismaClient, AccountType, ProductCondition, ProductStatus, SubscriptionStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { subscriptionExpiry } from "../src/backend/lib/time";
import { getSeedPhoneImages } from "../src/backend/lib/phone-images";
import { MOBILE_SPECS } from "../src/backend/lib/mobile-specs";
import { encryptOtp } from "../src/backend/lib/security";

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
    address: "Shop 14, Gaffar Market, Karol Bagh, New Delhi 110005",
    qcFrontPhoto: "/shops/shop-front.jpg",
    shopBackPhoto: "/shops/shop-counter.jpg",
    innerPhoto: "/shops/shop-inside.jpg",
  },
  {
    username: "nair",
    name: "Arjun Nair",
    shopName: "Nair Phone Store",
    phone: "9810001002",
    address: "22 MG Road Mobile Arcade, Bengaluru 560001",
    qcFrontPhoto: "/shops/shop-front.jpg",
    shopBackPhoto: "/shops/shop-back.jpg",
    innerPhoto: "/shops/shop-inside.jpg",
  },
  {
    username: "singh",
    name: "Harpreet Singh",
    shopName: "Singh Refurbished",
    phone: "9810001003",
    address: "Shop 8, Nehru Market, Ludhiana, Punjab 141001",
    qcFrontPhoto: "/shops/shop-front.jpg",
    shopBackPhoto: "/shops/shop-back.jpg",
    innerPhoto: "/shops/shop-inside.jpg",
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
    slug: "xiaomi-redmi-12c-64gb-matte-black",
    sellerUsername: "singh",
    brandSlug: "xiaomi",
    title: "Xiaomi Redmi 12C",
    modelName: "22120RN86I (Matte Black)",
    ram: "4GB",
    storage: "64GB",
    price: 4500,
    condition: ProductCondition.FAIR,
    description:
      "Tested entry-level Redmi 12C with clean display, working fingerprint sensor, and strong battery backup.",
    specifications: "Display: 6.71\" HD+ IPS\nChip: MediaTek Helio G85\nBattery: 5000mAh",
  },
  {
    slug: "motorola-moto-g54-128gb-midnight-blue",
    sellerUsername: "verma",
    brandSlug: "motorola",
    title: "Motorola Moto G54 5G",
    modelName: "XT2343-1 (Midnight Blue)",
    ram: "8GB",
    storage: "128GB",
    price: 5400,
    condition: ProductCondition.GOOD,
    description:
      "Clean stock Android 5G phone with 120Hz display and dual stereo speakers. Verified IMEI and zero repairs.",
    specifications: "Display: 6.5\" FHD+ 120Hz\nChip: Dimensity 7020\nBattery: 6000mAh",
  },
  {
    slug: "realme-narzo-60-128gb-mars-orange",
    sellerUsername: "nair",
    brandSlug: "realme",
    title: "Realme Narzo 60 5G",
    modelName: "RMX3750 (Mars Orange)",
    ram: "8GB",
    storage: "128GB",
    price: 6300,
    condition: ProductCondition.GOOD,
    description:
      "AMOLED 90Hz 5G smartphone with clean frame and original SuperVOOC fast charging support.",
    specifications: "Display: 6.43\" Super AMOLED\nChip: Dimensity 6020\nCamera: 64MP",
  },
  {
    slug: "xiaomi-redmi-note-12-128gb-ice-blue",
    sellerUsername: "singh",
    brandSlug: "xiaomi",
    title: "Xiaomi Redmi Note 12",
    modelName: "23021RAA2Y (Ice Blue)",
    ram: "6GB",
    storage: "128GB",
    price: 7800,
    condition: ProductCondition.EXCELLENT,
    description:
      "Crisp 120Hz AMOLED Redmi Note 12 in excellent condition. All sensors, cameras, and speakers QC passed.",
    specifications: "Display: 6.67\" 120Hz AMOLED\nChip: Snapdragon 685\nBattery: 5000mAh",
  },
  {
    slug: "vivo-t2x-5g-128gb-marine-blue",
    sellerUsername: "verma",
    brandSlug: "vivo",
    title: "Vivo T2x 5G",
    modelName: "PD2253F (Marine Blue)",
    ram: "6GB",
    storage: "128GB",
    price: 8900,
    condition: ProductCondition.GOOD,
    description:
      "Popular budget 5G device with clean display, 50MP main camera, and full day battery health.",
    specifications: "Display: 6.58\" FHD+ LCD\nChip: Dimensity 6020\nBattery: 5000mAh",
  },
  {
    slug: "oppo-a78-5g-128gb-glowing-blue",
    sellerUsername: "nair",
    brandSlug: "oppo",
    title: "Oppo A78 5G",
    modelName: "CPH2495 (Glowing Blue)",
    ram: "8GB",
    storage: "128GB",
    price: 10500,
    condition: ProductCondition.EXCELLENT,
    description:
      "Slim 5G smartphone with 33W SUPERVOOC support, spotless body, and verified Indian 5G bands.",
    specifications: "Display: 6.56\" 90Hz\nChip: Dimensity 700\nCamera: 50MP Dual",
  },
  {
    slug: "oneplus-nord-ce3-lite-128gb-pastel-lime",
    sellerUsername: "singh",
    brandSlug: "oneplus",
    title: "OnePlus Nord CE 3 Lite 5G",
    modelName: "CPH2467 (Pastel Lime)",
    ram: "8GB",
    storage: "128GB",
    price: 12500,
    condition: ProductCondition.EXCELLENT,
    description:
      "108MP camera OnePlus Nord CE 3 Lite in very clean condition with original display and 67W support.",
    specifications: "Display: 6.72\" 120Hz\nChip: Snapdragon 695 5G\nCamera: 108MP Triple",
  },
  {
    slug: "google-pixel-6a-128gb-chalk",
    sellerUsername: "verma",
    brandSlug: "google-pixel",
    title: "Google Pixel 6a 5G",
    modelName: "GX7AS (Chalk White)",
    ram: "6GB",
    storage: "128GB",
    price: 14200,
    condition: ProductCondition.EXCELLENT,
    description:
      "Compact Tensor-powered Pixel 6a with flagship camera processing, unlocked for all Indian 5G networks.",
    specifications: "Display: 6.1\" OLED\nChip: Google Tensor\nCamera: 12.2MP Dual Pixel",
  },
  {
    slug: "samsung-galaxy-a54-5g-128gb-white",
    sellerUsername: "nair",
    brandSlug: "samsung",
    title: "Samsung Galaxy A54 5G",
    modelName: "SM-A546E (Awesome White)",
    ram: "8GB",
    storage: "128GB",
    price: 16500,
    condition: ProductCondition.LIKE_NEW,
    description:
      "Like-new Galaxy A54 5G with OIS 50MP camera, IP67 rating, and bright 120Hz Super AMOLED panel.",
    specifications: "Display: 6.4\" 120Hz Super AMOLED\nChip: Exynos 1380\nCamera: 50MP OIS Triple",
  },
  {
    slug: "apple-iphone-11-128gb-product-red",
    sellerUsername: "verma",
    brandSlug: "apple",
    title: "Apple iPhone 11",
    modelName: "A2221 (Product Red)",
    ram: "4GB",
    storage: "128GB",
    price: 18800,
    condition: ProductCondition.EXCELLENT,
    description:
      "Original display iPhone 11 with working Face ID, True Tone active, 88% battery health, and box.",
    specifications: "Display: 6.1\" Liquid Retina\nChip: Apple A13 Bionic\nBattery: 88% Health",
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
      passwordEnc: encryptOtp("Subham@83019"),
    },
    {
      username: "vishal8155",
      name: "Vishal",
      shopName: "TRADe Owner",
      passwordHash: vishalHash,
      passwordEnc: encryptOtp("Vishal@83019"),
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
        passwordEnc: owner.passwordEnc,
      },
      create: {
        username: owner.username,
        name: owner.name,
        shopName: owner.shopName,
        accountType: AccountType.OWNER,
        isActive: true,
        passwordHash: owner.passwordHash,
        passwordEnc: owner.passwordEnc,
      },
    });
  }

  const harishHash = await bcrypt.hash("Harish@5657", 12);
  const harishEnc = encryptOtp("Harish@5657");
  await prisma.user.upsert({
    where: { username: "harish" },
    update: {
      name: "Harish",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: harishHash,
      passwordEnc: harishEnc,
    },
    create: {
      username: "harish",
      name: "Harish",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: harishHash,
      passwordEnc: harishEnc,
    },
  });

  await prisma.user.upsert({
    where: { username: "superadmin" },
    update: {
      name: "Operations Admin",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: adminHash,
      passwordEnc: encryptOtp("Admin@12345"),
    },
    create: {
      username: "superadmin",
      name: "Operations Admin",
      shopName: "TRADe Operations",
      accountType: AccountType.SUPER_ADMIN,
      isActive: true,
      passwordHash: adminHash,
      passwordEnc: encryptOtp("Admin@12345"),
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
        address: s.address,
        qcFrontPhoto: s.qcFrontPhoto,
        shopBackPhoto: s.shopBackPhoto,
        innerPhoto: s.innerPhoto,
        accountType: AccountType.USER,
        isActive: true,
        passwordHash: shopHash,
      },
      create: {
        username: s.username,
        name: s.name,
        shopName: s.shopName,
        phone: s.phone,
        address: s.address,
        qcFrontPhoto: s.qcFrontPhoto,
        shopBackPhoto: s.shopBackPhoto,
        innerPhoto: s.innerPhoto,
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

  // Remove old seeded flagship phones (> ₹20,000) when re-seeding budget catalog
  await prisma.product.deleteMany({
    where: {
      slug: { notIn: PRODUCTS.map((p) => p.slug) },
      price: { gt: 20000 },
    },
  });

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

  for (const spec of MOBILE_SPECS) {
    await prisma.mobileSpec.upsert({
      where: {
        brandSlug_modelName: {
          brandSlug: spec.brandSlug,
          modelName: spec.modelName,
        },
      },
      update: {
        ramOptions: spec.ramOptions,
        storageOptions: spec.storageOptions,
        specifications: spec.specifications,
      },
      create: spec,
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
