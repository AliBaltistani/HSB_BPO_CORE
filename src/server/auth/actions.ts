"use server";

import { signOut } from "@/server/auth/auth";
import { ROUTES } from "@/config/routes";

export async function signOutAction() {
  await signOut({ redirectTo: ROUTES.login });
}
