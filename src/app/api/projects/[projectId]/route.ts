import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserFromRequest, requireProjectRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createProjectSchema } from "@/lib/validators";

const paramsSchema = z.object({ projectId: z.string().cuid() });

export async function GET(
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

  const membership = await requireProjectRole(parsed.data.projectId, user.id, [
    Role.ADMIN,
    Role.MEMBER,
  ]);
  if (!membership) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  const project = await prisma.project.findUnique({
    where: { id: parsed.data.projectId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      tasks: {
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          creator: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  return NextResponse.json({ project });
}

export async function PATCH(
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
    const data = createProjectSchema.partial().parse(await req.json());
    const project = await prisma.project.update({
      where: { id: parsed.data.projectId },
      data,
    });
    return NextResponse.json({ project });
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

  await prisma.project.delete({ where: { id: parsed.data.projectId } });
  return NextResponse.json({ ok: true });
}
