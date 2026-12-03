import { notFound } from "next/navigation";

import { DevChat } from "./dev-chat";

export const metadata = {
  title: "Booking agent — dev",
};

export const dynamic = "force-dynamic";

/**
 * A browser for the booking agent, so the conversational product can be seen
 * working before a WhatsApp number exists.
 *
 * The agent behind this page is the real one — same prompt, same tools, same
 * database, same hold-then-confirm. Only the transport is different, and the
 * transport is the part that is waiting on Meta.
 *
 * Hidden unless `ENABLE_DEV_CHAT=true`, and never in production.
 */
export default function DevChatPage() {
  if (process.env.NODE_ENV === "production" || process.env.ENABLE_DEV_CHAT !== "true") {
    notFound();
  }
  return <DevChat slug="demo" />;
}
