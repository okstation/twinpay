import type { Database } from "@/integrations/supabase/types";

// Presentation-only demo switch: never use this to bypass server authorization.
export const DEVELOPMENT_MODE = true;
export const DEVELOPMENT_APPLICATIONS_KEY = ["development-applications"] as const;
export type DevelopmentApplication = Database["public"]["Tables"]["merchants"]["Row"];
export function developmentPage(view: "merchant" | "agent", page: string) {
  if (["admins", "members"].includes(page)) return view === "agent" ? "board" : "overview";
  return page;
}