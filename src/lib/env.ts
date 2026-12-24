import { z } from "zod";

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_PRODUCT_ANALYSIS_MODEL: z.string().optional(),
  MARKETPLACE_PROVIDER: z.string().optional(),
  MARKETPLACE_API_KEY: z.string().optional(),
  MARKETPLACE_API_SECRET: z.string().optional(),
  DAILY_ANALYSIS_LIMIT: z.coerce.number().int().positive().optional(),
});

export const env = serverEnvSchema.parse(process.env);

export function isSupabaseConfigured(): boolean {
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
