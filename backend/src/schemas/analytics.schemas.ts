import { z } from "zod";

export const analyticsQuerySchema = z.object({
  dias: z.coerce.number().int().min(1).max(365).optional().default(30),
});

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
