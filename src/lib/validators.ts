import { Role, TaskStatus } from "@prisma/client";
import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(100),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(100),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
});

export const addMemberSchema = z.object({
  email: z.string().email().toLowerCase(),
  role: z.enum(Role).default(Role.MEMBER),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional(),
  projectId: z.string().cuid(),
  assigneeId: z.string().cuid().optional(),
  dueDate: z.iso.datetime().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(TaskStatus).optional(),
  assigneeId: z.string().cuid().nullable().optional(),
  dueDate: z.iso.datetime().nullable().optional(),
});
