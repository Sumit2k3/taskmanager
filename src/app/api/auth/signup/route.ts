import { NextResponse } from "next/server";
import { z } from "zod";

import { createAuthToken, hashPassword, setAuthCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signupSchema } from "@/lib/validators";

export async function POST(req: Request) {
  try {
    const data = signupSchema.parse(await req.json());

    const exists = await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json({ message: "Email already registered." }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash: await hashPassword(data.password),
      },
      select: { id: true, email: true, name: true },
    });

    const token = createAuthToken({ userId: user.id, email: user.email });
    await setAuthCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
    }
    return NextResponse.json({ message: "Server error." }, { status: 500 });
  }
}
