import { z } from "zod";
const envSchema = z.object({
  VITE_API_BASE_URL: z.string().refine((value) => /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value), "Invalid API base URL").default("https://api.hoozhan-ekm.ir/api"),
});
export const env = envSchema.parse(import.meta.env);
