import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useProviders } from "../app/AppProviders";

/** Authorized mock user directory; a live integration supplies res.users. */
export function useParticipantNames(companyId: string): Map<string, string> {
  const providers = useProviders();
  const { data } = useQuery({
    queryKey: ["participant-directory", companyId],
    queryFn: () => providers.administration.listUsers(companyId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  return useMemo(() => new Map((data ?? []).map((user) => [user.id, user.name])), [data]);
}

/** Human-readable name for a participant; never invents an identity. */
export function participantName(userId: string | undefined, directory: Map<string, string>): string {
  if (!userId) return "System";
  if (userId === "System") return "System";
  const known = directory.get(userId);
  if (known) return known;
  if (/^[^@\s]+@[^@\s]+$/.test(userId)) return userId;
  // Supplied human names pass through; technical user ids never get invented names.
  if (/^user[-_.]/i.test(userId) || /^[0-9a-f]{8}-[0-9a-f-]{8,}$/i.test(userId)) return "Unknown participant";
  return userId;
}

export function participantInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}
