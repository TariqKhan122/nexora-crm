import { z } from "zod";

export const notificationReadSchema = z.object({ isRead: z.boolean() }).strict();
