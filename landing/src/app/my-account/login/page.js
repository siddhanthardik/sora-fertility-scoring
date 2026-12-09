import { redirect } from "next/navigation";
import {
  getConsumerSession,
  sanitizeConsumerRedirectPath,
} from "@/lib/consumer-auth";
import LoginClient from "./LoginClient";

export const revalidate = 0;

export default async function ConsumerLoginPage({ searchParams }) {
  const params = await searchParams;
  const safeNext = sanitizeConsumerRedirectPath(params?.next, "/my-journey");

  // Skip unnecessary reauthentication when user already has an active consumer session
  const { user } = await getConsumerSession();
  if (user) {
    redirect(safeNext);
  }

  return <LoginClient />;
}
