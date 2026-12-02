import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { EnquirySource } from "@prisma/client";
import { generateCode } from "@/lib/format";
import { createAdminNotification } from "@/lib/activity";
import { checkRateLimit } from "@/lib/rate-limit";

const enquirySchema = z.object({
  customerName: z.string().min(2, "Your name is required").max(80),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().email().optional().or(z.literal("")),
  interestedModel: z.string().max(150).optional(),
  productId: z.string().optional(),
  message: z.string().min(3, "Please enter a brief message").max(1500),
  source: z
    .enum(["CONTACT_FORM", "PRODUCT_PAGE", "WHATSAPP", "PHONE_CALL", "WEBSITE_CHAT"])
    .default("CONTACT_FORM"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit({
      key: `enquiry:${ip}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many enquiries sent. Please try again in a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid enquiry details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const customer = await prisma.customer.upsert({
      where: { phone: d.phone },
      update: {
        ...(d.email ? { email: d.email } : {}),
      },
      create: {
        name: d.customerName,
        phone: d.phone,
        email: d.email || null,
      },
    });

    const enquiry = await prisma.enquiry.create({
      data: {
        enquiryNumber: generateCode("ENQ"),
        customerName: d.customerName,
        phone: d.phone,
        email: d.email || null,
        interestedModel: d.interestedModel || null,
        productId: d.productId || null,
        customerId: customer.id,
        message: d.message,
        source: d.source as EnquirySource,
      },
    });

    await createAdminNotification({
      title: `New Lead ${enquiry.enquiryNumber}`,
      message: `${d.customerName} (${d.phone}) enquired${d.interestedModel ? ` about ${d.interestedModel}` : ""}.`,
      type: "ENQUIRY",
      link: `/admin/enquiries/${enquiry.id}`,
    });

    return NextResponse.json({ enquiry }, { status: 201 });
  } catch (err) {
    console.error("POST /api/enquiries error:", err);
    return NextResponse.json(
      { error: "Unable to submit enquiry." },
      { status: 500 }
    );
  }
}
