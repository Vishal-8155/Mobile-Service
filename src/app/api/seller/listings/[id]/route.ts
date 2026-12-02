import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminRole, requireActiveUserApi } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUserApi();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const product = await prisma.product.findUnique({ where: { id } });

  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  if (product.sellerId !== auth.user.id && !isAdminRole(auth.user.accountType)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (product.status === "RESERVED" || product.status === "SOLD") {
    return NextResponse.json(
      { error: `Cannot remove a listing that is ${product.status}` },
      { status: 409 }
    );
  }

  await prisma.product.update({
    where: { id: product.id },
    data: { status: "ARCHIVED" },
  });

  return NextResponse.json({ ok: true });
}
