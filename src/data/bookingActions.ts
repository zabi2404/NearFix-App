import { fetchAuthSession, getCurrentUser } from "aws-amplify/auth";
import { gql, listAll } from "@/lib/amplify";
import { verifiedRoles } from "@/lib/roles";
import {
  bookingPatch,
  otherParticipant,
  type BookingAction,
  type ParticipantRole,
  type Proposal,
} from "@/lib/bookingLifecycle";
import { bookingFields, type Booking } from "./marketplace";

export async function assertRole(userId: string, role: ParticipantRole) {
  const [{ userId: currentId }, session] = await Promise.all([
    getCurrentUser(),
    fetchAuthSession(),
  ]);
  if (
    currentId !== userId ||
    !verifiedRoles(session.tokens?.idToken?.payload["cognito:groups"]).includes(
      role,
    )
  )
    throw new Error("Your session or workspace changed. Sign in again.");
}
async function getBooking(id: string) {
  const { getBooking: booking } = await gql<{ getBooking: Booking | null }>(
    `query Booking($id: ID!) { getBooking(id: $id) { ${bookingFields} } }`,
    { id },
  );
  if (!booking) throw new Error("This booking is no longer available.");
  return booking;
}
// Development contract matches the web API. A conditional write guards against
// stale proposals/duplicate transitions, but it is not a substitute for the
// shared backend validating all participants and business rules in production.
export async function performBookingAction(
  snapshot: Booking,
  role: ParticipantRole,
  userId: string,
  action: BookingAction,
  proposal?: Proposal,
) {
  await assertRole(userId, role);
  const booking = await getBooking(snapshot.id);
  if (booking.updatedAt !== snapshot.updatedAt)
    throw new Error(
      "Booking changed since you opened it. Refresh and review the latest details.",
    );
  const patch = bookingPatch(booking, role, userId, action, proposal);
  const condition = {
    updatedAt: { eq: booking.updatedAt },
    [role === "CUSTOMER" ? "userId" : "providerUserId"]: { eq: userId },
  };
  const result = await gql<{ updateBooking: Booking | null }>(
    `mutation ChangeBooking($input: UpdateBookingInput!, $condition: ModelBookingConditionInput) { updateBooking(input: $input, condition: $condition) { ${bookingFields} } }`,
    { input: { id: booking.id, ...patch }, condition },
  );
  if (!result.updateBooking) throw new Error("Booking was not updated.");
  return result.updateBooking;
}
export type BookingMessage = {
  id: string;
  bookingId: string;
  senderId: string;
  recipientId: string;
  message: string;
  createdAt: string;
};
const messageFields = "id bookingId senderId recipientId message createdAt";
export async function listMessages(
  bookingId: string,
  userId: string,
  role: ParticipantRole,
) {
  await assertRole(userId, role);
  const booking = await getBooking(bookingId);
  const other = otherParticipant(booking, userId);
  const messages = await listAll<BookingMessage>(
    `query Messages($filter: ModelBookingMessageFilterInput, $limit: Int, $nextToken: String) { listBookingMessages(filter: $filter, limit: $limit, nextToken: $nextToken) { items { ${messageFields} } nextToken } }`,
    "listBookingMessages",
    { bookingId: { eq: bookingId } },
  );
  return messages
    .filter(
      (message) =>
        (message.senderId === userId && message.recipientId === other) ||
        (message.senderId === other && message.recipientId === userId),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function sendMessage(
  bookingId: string,
  userId: string,
  role: ParticipantRole,
  text: string,
) {
  const message = text.trim();
  if (!message || message.length > 2000)
    throw new Error("Enter a message up to 2,000 characters.");
  await assertRole(userId, role);
  const booking = await getBooking(bookingId);
  const recipientId = otherParticipant(booking, userId);
  const result = await gql<{ createBookingMessage: BookingMessage | null }>(
    `mutation SendMessage($input: CreateBookingMessageInput!) { createBookingMessage(input: $input) { ${messageFields} } }`,
    { input: { bookingId, senderId: userId, recipientId, message } },
  );
  if (!result.createBookingMessage) throw new Error("Message was not sent.");
  return result.createBookingMessage;
}
