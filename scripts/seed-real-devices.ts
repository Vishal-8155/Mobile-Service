import { PrismaClient } from "@prisma/client";
import { replaceCatalogWithRealDevices } from "../src/backend/lib/real-devices";

const prisma = new PrismaClient();

async function main() {
  const owner =
    (await prisma.user.findUnique({ where: { username: "vishal8155" } })) ??
    (await prisma.user.findFirstOrThrow({ where: { accountType: "OWNER" } }));

  const created = await replaceCatalogWithRealDevices(prisma, owner.id);
  console.log("REAL_DEVICES_SEEDED:", JSON.stringify(created, null, 2));
}

main()
  .catch((err) => {
    console.error("Failed to seed real devices:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
