import { Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getAuthUserFromRequest, requireProjectRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateTaskSchema } from "@/lib/validators";

const paramsSchema = z.object({ taskId: z.string().cuid() });

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid task id." }, { status: 400 });
  }

  const currentTask = await prisma.task.findUnique({
    where: { id: parsed.data.taskId },
    select: { id: true, projectId: true },
  });
  if (!currentTask) {
    return NextResponse.json({ message: "Task not found." }, { status: 404 });
  }

  const membership = await requireProjectRole(currentTask.projectId, user.id, [Role.ADMIN, Role.MEMBER]);
  if (!membership) {
    return NextResponse.json({ message: "Forbidden." }, { status: 403 });
  }

  try {
    const data = updateTaskSchema.parse(await req.json());

    if (typeof data.assigneeId === "string") {
      const assigneeMember = await prisma.projectMember.findUnique({
        where: {
          projectId_userId: { projectId: currentTask.projectId, userId: data.assigneeId },
        },
      });
      if (!assigneeMember) {
        return NextResponse.json({ message: "Assignee is not a project member." }, { status: 400 });
      }
    }

    const task = await prisma.task.update({
      where: { id: currentTask.id },
      data: {
        ...data,
        dueDate:
          data.dueDate === undefined
            ? undefined
            : data.dueDate === null
              ? null
              : new Date(data.dueDate),
      },
      include: {
        project: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
        creator: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ task });
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid task id." }, { status: 400 });
  }

  const currentTask = await prisma.task.findUnique({
    where: { id: parsed.data.taskId },
    select: { id: true, projectId: true },
  });
  if (!currentTask) {
    return NextResponse.json({ message: "Task not found." }, { status: 404 });
  }

  const membership = await requireProjectRole(currentTask.projectId, user.id, [Role.ADMIN]);
  if (!membership) {
    return NextResponse.json({ message: "Only admins can delete tasks." }, { status: 403 });
  }

  await prisma.task.delete({ where: { id: currentTask.id } });
  return NextResponse.json({ ok: true });
}
