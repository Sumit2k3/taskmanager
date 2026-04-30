import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUserFromRequest, requireProjectRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createTaskSchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const tasks = await prisma.task.findMany({
    where: {
      project: {
        members: {
          some: { userId: user.id },
        },
      },
    },
    include: {
      project: { select: { id: true, name: true } },
      assignee: { select: { id: true, name: true, email: true } },
      creator: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  try {
    const data = createTaskSchema.parse(await req.json());

    const membership = await requireProjectRole(data.projectId, user.id, [Role.ADMIN, Role.MEMBER]);
    if (!membership) {
      return NextResponse.json({ message: "Forbidden." }, { status: 403 });
    }

    if (data.assigneeId) {
      const assigneeMember = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: data.projectId, userId: data.assigneeId },
        },
      });
      if (!assigneeMember) {
        return NextResponse.json({ message: "Assignee is not a project member." }, { status: 400 });
      }
    }

    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        projectId: data.projectId,
        assigneeId: data.assigneeId,
        creatorId: user.id,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
}
