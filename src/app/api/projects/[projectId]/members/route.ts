import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserFromRequest, requireProjectRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addMemberSchema } from "@/lib/validators";

const paramsSchema = z.object({ projectId: z.string().cuid() });
const querySchema = z.object({ userId: z.string().cuid() });

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid project id." }, { status: 400 });
  }

  const membership = await requireProjectRole(parsed.data.projectId, user.id, [Role.ADMIN]);
  if (!membership) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  try {
    const data = addMemberSchema.parse(await req.json());
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    });

    if (!existingUser) {
      return NextResponse.json({ message: "User with this email does not exist." }, { status: 404 });
    }

    const projectMember = await prisma.projectMember.upsert({
      where: {
        projectId_userId: { projectId: parsed.data.projectId, userId: existingUser.id },
      },
      update: { role: data.role },
      create: {
        projectId: parsed.data.projectId,
        userId: existingUser.id,
        role: data.role,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ member: projectMember }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid project id." }, { status: 400 });
  }

  const membership = await requireProjectRole(parsed.data.projectId, user.id, [Role.ADMIN]);
  if (!membership) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  const query = querySchema.safeParse({ userId: req.nextUrl.searchParams.get("userId") });
  if (!query.success) {
    return NextResponse.json({ message: "Invalid user id." }, { status: 400 });
  }

  if (query.data.userId === user.id) {
    return NextResponse.json({ message: "Admins cannot remove themselves." }, { status: 400 });
  }

  await prisma.projectMember.delete({
    where: {
      projectId_userId: { projectId: parsed.data.projectId, userId: query.data.userId },
    },
  });

  return NextResponse.json({ ok: true });
}
