export type BookingStatus =
  "PENDING" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "CANCELED";
export type ChangeStatus = "NONE" | "PENDING" | "REJECTED";
export type ParticipantRole = "CUSTOMER" | "PROVIDER";
export type BookingAction =
  | "PROPOSE"
  | "APPROVE"
  | "REJECT"
  | "ACCEPT"
  | "DECLINE"
  | "ARRIVE"
  | "START"
  | "COMPLETE"
  | "CANCEL";
export type LifecycleBooking = {
  userId: string;
  providerUserId: string;
  status?: string | null;
  changeStatus: string;
  arrivedAt?: string | null;
  scheduledAt?: string | null;
  location: string;
  agreedPrice: number;
  proposedScheduledAt?: string | null;
  proposedLocation?: string | null;
  proposedPrice?: number | null;
};
export function availableActions(
  booking: LifecycleBooking,
  role: string,
  userId: string,
): BookingAction[] {
  if (role !== "CUSTOMER" && role !== "PROVIDER") return [];
  if (
    (role === "CUSTOMER" ? booking.userId : booking.providerUserId) !== userId
  )
    return [];
  const status = booking.status ?? "PENDING";
  if (!["PENDING", "ACCEPTED", "IN_PROGRESS"].includes(status)) return [];
  if (role === "CUSTOMER") {
    const result: BookingAction[] = [];
    if (["PENDING", "ACCEPTED"].includes(status)) {
      if (booking.changeStatus === "PENDING") result.push("APPROVE", "REJECT");
      result.push("CANCEL");
    }
    return result;
  }
  if (booking.changeStatus === "PENDING") return [];
  switch (status) {
    case "PENDING":
      return ["PROPOSE", "ACCEPT", "DECLINE"];
    case "ACCEPTED":
      return [
        "PROPOSE",
        ...(booking.arrivedAt ? [] : ["ARRIVE" as const]),
        "START",
      ];
    case "IN_PROGRESS":
      return ["COMPLETE"];
    default:
      return [];
  }
}
export type Proposal = {
  scheduledAt: string;
  location: string;
  price: number;
  note: string;
};
const clearProposal = {
  proposedScheduledAt: null,
  proposedLocation: null,
  proposedPrice: null,
  proposalNote: null,
};
export function bookingPatch(
  booking: LifecycleBooking,
  role: ParticipantRole,
  userId: string,
  action: BookingAction,
  proposal?: Proposal,
  now = new Date(),
): Record<string, unknown> {
  if (!availableActions(booking, role, userId).includes(action))
    throw new Error("This action is no longer available. Refresh the booking.");
  if (action === "PROPOSE") {
    if (
      !proposal ||
      !proposal.location.trim() ||
      !Number.isInteger(proposal.price) ||
      proposal.price < 0 ||
      proposal.price > 2147483647 ||
      !Number.isFinite(Date.parse(proposal.scheduledAt)) ||
      Date.parse(proposal.scheduledAt) <= now.getTime()
    )
      throw new Error(
        "Enter a future date, valid location and whole-number price.",
      );
    return {
      changeStatus: "PENDING",
      proposedScheduledAt: new Date(proposal.scheduledAt).toISOString(),
      proposedLocation: proposal.location.trim(),
      proposedPrice: proposal.price,
      proposalNote: proposal.note.trim() || null,
    };
  }
  if (action === "APPROVE") {
    return {
      ...clearProposal,
      scheduledAt: booking.proposedScheduledAt ?? booking.scheduledAt,
      location: booking.proposedLocation ?? booking.location,
      agreedPrice: booking.proposedPrice ?? booking.agreedPrice,
      changeStatus: "NONE",
    };
  }
  if (action === "REJECT")
    return { ...clearProposal, changeStatus: "REJECTED" };
  if (action === "ACCEPT") return { status: "ACCEPTED" };
  if (action === "DECLINE" || action === "CANCEL")
    return {
      ...clearProposal,
      changeStatus: "NONE",
      status: "CANCELED",
      canceledBy: userId,
      canceledReason:
        action === "DECLINE" ? "Declined by provider" : "Canceled by customer",
    };
  if (action === "ARRIVE") return { arrivedAt: now.toISOString() };
  if (action === "START")
    return { status: "IN_PROGRESS", startedAt: now.toISOString() };
  return { status: "COMPLETED", completedAt: now.toISOString() };
}
export function otherParticipant(
  booking: Pick<LifecycleBooking, "userId" | "providerUserId">,
  userId: string,
): string {
  if (booking.userId === userId && booking.providerUserId !== userId)
    return booking.providerUserId;
  if (booking.providerUserId === userId && booking.userId !== userId)
    return booking.userId;
  throw new Error("This conversation does not belong to your account.");
}
