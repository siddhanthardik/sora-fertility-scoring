import { redirect } from "next/navigation";
import { getConsumerSession } from "@/lib/consumer-auth";
import JourneyShell from "./JourneyShell";

export const metadata = {
  title: "My Journey | SORA Fertility",
  robots: { index: false, follow: false },
};

export default async function MyJourneyLayout({ children }) {
  const { user } = await getConsumerSession();
  if (!user) {
    redirect("/my-account/login");
  }

  return <JourneyShell userEmail={user.email}>{children}</JourneyShell>;
}
