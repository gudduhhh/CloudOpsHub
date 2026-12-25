import { getCurrentUser, type LocalUser } from "@/lib/local-auth";

export type LocalSession = {
  user: LocalUser;
};

export async function loadLocalSession(): Promise<LocalSession | null> {
  if (typeof window === "undefined") return null;

  const user = await getCurrentUser();

  return user ? { user } : null;
}
