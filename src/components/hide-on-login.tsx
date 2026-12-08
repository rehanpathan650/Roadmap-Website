"use client";

import { usePathname } from "next/navigation";

/** Renders its children everywhere except the login page. */
export function HideOnLogin({ children }: { children: React.ReactNode }) {
  return usePathname() === "/login" ? null : <>{children}</>;
}
