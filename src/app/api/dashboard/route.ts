import { TaskStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { getAuthUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const now = new Date();
  const where = {
    project: {
      members: { some: { userId: user.id } },
    },
  };

  const [total, todo, inProgress, done, overdue, myTasks] = await Promise.all([
    prisma.task.count({ where }),
    prisma.task.count({ where: { ...where, status: TaskStatus.TODO } }),
    prisma.task.count({ where: { ...where, status: TaskStatus.IN_PROGRESS } }),
    prisma.task.count({ where: { ...where, status: TaskStatus.DONE } }),
    prisma.task.count({
      where: {
        ...where,
        status: { not: TaskStatus.DONE },
        dueDate: { lt: now },
      },
    }),
    prisma.task.findMany({
      where: {
        ...where,
        assigneeId: user.id,
      },
      include: {
        project: { select: { id: true, name: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
      take: 10,
    }),
  ]);

  return NextResponse.json({
    stats: { total, todo, inProgress, done, overdue },
    myTasks,
  });
}
