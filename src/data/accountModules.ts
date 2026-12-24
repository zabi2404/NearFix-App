import { requireReviewable, supportMessage } from "@/lib/moduleGuards";
import { fetchAuthSession, getCurrentUser } from "aws-amplify/auth";
import { gql, listAll } from "@/lib/amplify";
import { verifiedRoles, type Role } from "@/lib/roles";
import { bookingFields, type Booking } from "./marketplace";
import { assertRole } from "./bookingActions";

export async function assertAccount(userId: string, role?: Role) {
  const [{ userId: current }, session] = await Promise.all([
    getCurrentUser(),
    fetchAuthSession(),
  ]);
  if (
    current !== userId ||
    !session.tokens ||
    (role &&
      !verifiedRoles(
        session.tokens.idToken?.payload["cognito:groups"],
      ).includes(role))
  )
    throw new Error("Your session or role changed. Please sign in again.");
}
export type Notification = {
  id: string;
  userId: string;
  title?: string | null;
  description?: string | null;
  isRead?: boolean | null;
  createdAt: string;
  updatedAt: string;
};
const notificationFields =
  "id userId title description isRead createdAt updatedAt";
export async function listNotifications(userId: string) {
  await assertAccount(userId);
  const rows = await listAll<Notification>(
    `query Notices($filter:ModelNotificationFilterInput,$limit:Int,$nextToken:String){listNotifications(filter:$filter,limit:$limit,nextToken:$nextToken){items{${notificationFields}} nextToken}}`,
    "listNotifications",
    { userId: { eq: userId } },
  );
  return rows
    .filter((x) => x.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function markNotification(userId: string, item: Notification) {
  await assertAccount(userId);
  if (item.userId !== userId)
    throw new Error("This notification does not belong to you.");
  const { updateNotification } = await gql<{
    updateNotification: Notification | null;
  }>(
    `mutation ReadNotice($input:UpdateNotificationInput!,$condition:ModelNotificationConditionInput){updateNotification(input:$input,condition:$condition){${notificationFields}}}`,
    {
      input: { id: item.id, isRead: true },
      condition: { userId: { eq: userId }, updatedAt: { eq: item.updatedAt } },
    },
  );
  if (!updateNotification) throw new Error("Notification was not updated.");
  return updateNotification;
}

// Booking updates and incoming messages are shown as activity, not invented push notifications.
export type IncomingMessage = {
  id: string;
  bookingId: string;
  senderId: string;
  recipientId: string;
  message: string;
  createdAt: string;
};
export async function listIncomingMessages(
  userId: string,
  role: "CUSTOMER" | "PROVIDER",
  bookings: Booking[],
) {
  await assertRole(userId, role);
  const messages = await listAll<IncomingMessage>(
    "query Incoming($filter:ModelBookingMessageFilterInput,$limit:Int,$nextToken:String){listBookingMessages(filter:$filter,limit:$limit,nextToken:$nextToken){items{id bookingId senderId recipientId message createdAt} nextToken}}",
    "listBookingMessages",
    { recipientId: { eq: userId } },
  );
  const map = new Map(
    bookings.map((b) => [
      b.id,
      role === "CUSTOMER" ? b.providerUserId : b.userId,
    ]),
  );
  return messages
    .filter(
      (x) => x.recipientId === userId && map.get(x.bookingId) === x.senderId,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type Review = {
  id: string;
  bookingId: string;
  reviewerId: string;
  revieweeId: string;
  rating: number;
  comment?: string | null;
  type?: string | null;
  createdAt: string;
};
const reviewFields =
  "id bookingId reviewerId revieweeId rating comment type createdAt";
export async function listReviews(providerId: string) {
  const rows = await listAll<Review>(
    `query Reviews($filter:ModelReviewsFilterInput,$limit:Int,$nextToken:String){listReviews(filter:$filter,limit:$limit,nextToken:$nextToken){items{${reviewFields}} nextToken}}`,
    "listReviews",
    { revieweeId: { eq: providerId } },
  );
  return rows
    .filter(
      (x) =>
        x.revieweeId === providerId &&
        (x.type === "CUSTOMER_TO_PROVIDER" || !x.type),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function listMyReviews(userId: string) {
  await assertRole(userId, "CUSTOMER");
  const rows = await listAll<Review>(
    `query MyReviews($filter:ModelReviewsFilterInput,$limit:Int,$nextToken:String){listReviews(filter:$filter,limit:$limit,nextToken:$nextToken){items{${reviewFields}} nextToken}}`,
    "listReviews",
    { reviewerId: { eq: userId } },
  );
  return rows.filter((x) => x.reviewerId === userId);
}
export async function submitReview(
  userId: string,
  bookingId: string,
  rating: number,
  comment: string,
) {
  await assertRole(userId, "CUSTOMER");
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    comment.length > 2000
  )
    throw new Error(
      "Choose a rating from 1 to 5 and a comment up to 2,000 characters.",
    );
  const { getBooking: booking } = await gql<{ getBooking: Booking | null }>(
    `query ReviewBooking($id:ID!){getBooking(id:$id){${bookingFields}}}`,
    { id: bookingId },
  );
  if (!booking) throw new Error("Booking unavailable.");
  const existing = await listMyReviews(userId);
  requireReviewable(
    booking,
    userId,
    existing.some((x) => x.bookingId === booking.id),
    rating,
    comment,
  );
  const { createReviews } = await gql<{ createReviews: Review | null }>(
    `mutation Review($input:CreateReviewsInput!){createReviews(input:$input){${reviewFields}}}`,
    {
      input: {
        id: `customer-review-${booking.id}`,
        bookingId: booking.id,
        reviewerId: userId,
        revieweeId: booking.providerId,
        rating,
        comment: comment.trim() || null,
        type: "CUSTOMER_TO_PROVIDER",
      },
    },
  );
  if (!createReviews) throw new Error("Review was not created.");
  return createReviews;
}

export type Ticket = {
  id: string;
  userId: string;
  submitterRole: "CUSTOMER" | "PROVIDER";
  complaint: string;
  status?: "OPEN" | "IN_REVIEW" | "RESOLVED" | null;
  adminResponse?: string | null;
  againstUserId?: string | null;
  createdAt: string;
  updatedAt: string;
};
export const ticketFields =
  "id userId submitterRole complaint status adminResponse againstUserId createdAt updatedAt";
export async function listTickets(
  userId: string,
  role: "CUSTOMER" | "PROVIDER",
) {
  await assertRole(userId, role);
  const rows = await listAll<Ticket>(
    `query Tickets($filter:ModelSupportFilterInput,$limit:Int,$nextToken:String){listSupports(filter:$filter,limit:$limit,nextToken:$nextToken){items{${ticketFields}} nextToken}}`,
    "listSupports",
    { userId: { eq: userId } },
  );
  return rows
    .filter((x) => x.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function createTicket(
  userId: string,
  role: "CUSTOMER" | "PROVIDER",
  complaint: string,
  bookingId?: string,
) {
  await assertRole(userId, role);
  const body = supportMessage(complaint);
  let againstUserId: string | undefined;
  if (bookingId) {
    const { getBooking: booking } = await gql<{ getBooking: Booking | null }>(
      `query TicketBooking($id:ID!){getBooking(id:$id){${bookingFields}}}`,
      { id: bookingId },
    );
    if (
      !booking ||
      (role === "CUSTOMER" ? booking.userId : booking.providerUserId) !== userId
    )
      throw new Error("Select your own booking.");
    againstUserId =
      role === "CUSTOMER" ? booking.providerUserId : booking.userId;
  }
  const { createSupport } = await gql<{ createSupport: Ticket | null }>(
    `mutation SupportTicket($input:CreateSupportInput!){createSupport(input:$input){${ticketFields}}}`,
    {
      input: {
        userId,
        submitterRole: role,
        complaint: bookingId ? `Booking ${bookingId}: ${body}` : body,
        againstUserId: againstUserId ?? null,
        status: "OPEN",
      },
    },
  );
  if (!createSupport) throw new Error("Ticket was not created.");
  return createSupport;
}
