import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Role } from "@/lib/roles";
import { listBookings, type Booking, type Service } from "@/data/marketplace";
import {
  createTicket,
  listIncomingMessages,
  listMyReviews,
  listNotifications,
  listReviews,
  listTickets,
  markNotification,
  submitReview,
} from "@/data/accountModules";
import {
  Action,
  LoadState,
  body,
  card,
  errText,
  heading,
  inputStyle,
} from "./Ui";
export function NotificationInbox({
  userId,
  role,
  openBooking,
}: {
  userId: string;
  role: Role;
  openBooking: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [onlyUnread, setOnlyUnread] = useState(false);
  const key = ["notices", userId];
  const notices = useQuery({
    queryKey: key,
    queryFn: () => listNotifications(userId),
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });
  const bookingQuery = useQuery({
    queryKey: ["bookings", userId, role],
    queryFn: () => listBookings(role, userId),
    enabled: role !== "ADMIN",
    refetchInterval: 15000,
  });
  const messages = useQuery({
    queryKey: [
      "incoming-messages",
      userId,
      role,
      bookingQuery.data?.map((x) => x.id).join(","),
    ],
    queryFn: () =>
      listIncomingMessages(
        userId,
        role as "CUSTOMER" | "PROVIDER",
        bookingQuery.data ?? [],
      ),
    enabled: role !== "ADMIN" && !!bookingQuery.data,
    refetchInterval: 15000,
  });
  const mark = useMutation({
    mutationFn: (item: NonNullable<typeof notices.data>[number]) =>
      markNotification(userId, item),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  const filtered = (notices.data ?? []).filter((n) => !onlyUnread || !n.isRead);
  const unread = notices.data?.filter((n) => !n.isRead).length ?? 0;
  return (
    <View className="gap-3">
      <Text className={heading}>Notifications · {unread} unread</Text>
      <Action
        secondary
        title={onlyUnread ? "Show all" : "Unread only"}
        onPress={() => setOnlyUnread(!onlyUnread)}
      />
      <Action
        secondary
        title="Refresh"
        disabled={notices.isFetching}
        onPress={() => {
          void notices.refetch();
          if (role !== "ADMIN") {
            void bookingQuery.refetch();
            if (bookingQuery.data) void messages.refetch();
          }
        }}
      />
      <LoadState
        loading={notices.isLoading}
        error={notices.error}
        retry={() => void notices.refetch()}
        empty={
          !notices.isLoading && !notices.error && !filtered.length
            ? "No notifications."
            : undefined
        }
      />
      {mark.error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {errText(mark.error)}
        </Text>
      )}
      {!notices.error &&
        filtered.map((n) => (
          <View key={n.id} className={`${card} gap-2`}>
            <Text className={heading}>{n.title || "NearFix update"}</Text>
            <Text className={body}>
              {n.description || "Account activity"} ·{" "}
              {new Date(n.createdAt).toLocaleString()}
            </Text>
            {!n.isRead && (
              <Action
                secondary
                title="Mark as read"
                disabled={mark.isPending}
                onPress={() => mark.mutate(n)}
              />
            )}
          </View>
        ))}
      {role !== "ADMIN" && !onlyUnread && (
        <>
          <Text className={heading}>Recent booking activity</Text>
          {(bookingQuery.data ?? []).slice(0, 10).map((b) => (
            <View key={b.id} className={`${card} gap-2`}>
              <Text className={body}>
                {b.status ?? "PENDING"} · {b.description || "Booking request"}
              </Text>
              {b.changeStatus === "PENDING" && (
                <Text className={body}>Change proposal pending</Text>
              )}
              <Action
                secondary
                title="Open booking"
                onPress={() => openBooking(b.id)}
              />
            </View>
          ))}
          <Text className={heading}>Incoming messages</Text>
          <LoadState
            loading={messages.isLoading}
            error={messages.error || bookingQuery.error}
            retry={() => {
              void bookingQuery.refetch();
              if (bookingQuery.data) void messages.refetch();
            }}
            empty={
              !messages.isLoading && !messages.error && !messages.data?.length
                ? "No incoming messages."
                : undefined
            }
          />
          {messages.data?.slice(0, 15).map((m) => (
            <View key={m.id} className={`${card} gap-2`}>
              <Text className={body}>{m.message}</Text>
              <Action
                secondary
                title="Open conversation"
                onPress={() => openBooking(m.bookingId)}
              />
            </View>
          ))}
        </>
      )}
    </View>
  );
}
export function ReviewPanel({
  booking,
  userId,
}: {
  booking: Booking;
  userId: string;
}) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const key = ["my-reviews", userId];
  const existing = useQuery({
    queryKey: key,
    queryFn: () => listMyReviews(userId),
  });
  const saved = existing.data?.find((x) => x.bookingId === booking.id);
  const submit = useMutation({
    mutationFn: () => submitReview(userId, booking.id, rating, comment),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: key });
      await qc.invalidateQueries({ queryKey: ["reviews", booking.providerId] });
    },
  });
  return (
    <View className={`${card} gap-2`}>
      <Text className={heading}>Review the service</Text>
      <LoadState
        loading={existing.isLoading}
        error={existing.error}
        retry={() => void existing.refetch()}
      />
      {saved ? (
        <>
          <Text className={body}>Your rating: {saved.rating}/5</Text>
          <Text className={body}>{saved.comment || "No comment"}</Text>
        </>
      ) : (
        !existing.isLoading &&
        !existing.error && (
          <>
            <View className="flex-row flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((x) => (
                <Action
                  key={x}
                  title={`★ ${x}`}
                  secondary={rating !== x}
                  onPress={() => setRating(x)}
                />
              ))}
            </View>
            <TextInput
              accessibilityLabel="Review comment"
              className={inputStyle}
              multiline
              maxLength={2000}
              placeholder="Share your experience"
              placeholderTextColor="#64748B"
              value={comment}
              onChangeText={setComment}
            />
            {submit.error && (
              <Text className="text-red-600">{errText(submit.error)}</Text>
            )}
            <Action
              title={submit.isPending ? "Submitting…" : "Submit review"}
              disabled={submit.isPending || !rating}
              onPress={() => submit.mutate()}
            />
          </>
        )
      )}
    </View>
  );
}
export function ProviderReviews({ providerId }: { providerId: string }) {
  const query = useQuery({
    queryKey: ["reviews", providerId],
    queryFn: () => listReviews(providerId),
  });
  const rows = query.data ?? [];
  const average = rows.length
    ? rows.reduce((sum, x) => sum + x.rating, 0) / rows.length
    : 0;
  return (
    <View className="gap-2">
      <Text className={heading}>Reviews and ratings</Text>
      {rows.length > 0 && (
        <Text className={body}>
          {average.toFixed(1)}/5 · {rows.length} reviews
        </Text>
      )}
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
        empty={
          !query.isLoading && !query.error && !rows.length
            ? "No reviews yet."
            : undefined
        }
      />
      {!query.error &&
        rows.map((r) => (
          <View key={r.id} className={`${card} gap-1`}>
            <Text className={heading}>★ {r.rating}/5</Text>
            <Text className={body}>{r.comment || "No written comment"}</Text>
            <Text className={body}>
              {new Date(r.createdAt).toLocaleDateString()}
            </Text>
          </View>
        ))}
    </View>
  );
}
export function SupportDesk({
  userId,
  role,
}: {
  userId: string;
  role: "CUSTOMER" | "PROVIDER";
}) {
  const qc = useQueryClient();
  const key = ["support", userId];
  const tickets = useQuery({
    queryKey: key,
    queryFn: () => listTickets(userId, role),
    refetchInterval: 15000,
  });
  const bookings = useQuery({
    queryKey: ["bookings", userId, role],
    queryFn: () => listBookings(role, userId),
  });
  const [complaint, setComplaint] = useState("");
  const [bookingId, setBookingId] = useState<string | undefined>();
  const submit = useMutation({
    mutationFn: () => createTicket(userId, role, complaint, bookingId),
    onSuccess: async () => {
      setComplaint("");
      setBookingId(undefined);
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <View className="gap-3">
      <Text className={heading}>Support</Text>
      <View className={`${card} gap-3`}>
        <Text className={body}>
          Describe the issue. You can associate it with one of your bookings.
        </Text>
        <TextInput
          accessibilityLabel="Support complaint"
          className={inputStyle}
          multiline
          value={complaint}
          onChangeText={setComplaint}
          maxLength={5000}
        />
        <Action
          secondary={!!bookingId}
          title="General request"
          onPress={() => setBookingId(undefined)}
        />
        {bookings.data?.slice(0, 20).map((b) => (
          <Action
            key={b.id}
            secondary={bookingId !== b.id}
            title={`${b.description?.slice(0, 40) || "Booking"} (${b.status ?? "PENDING"})`}
            onPress={() => setBookingId(b.id)}
          />
        ))}
        {submit.error && (
          <Text className="text-red-600">{errText(submit.error)}</Text>
        )}
        <Action
          title={submit.isPending ? "Submitting…" : "Submit support ticket"}
          disabled={submit.isPending || complaint.trim().length < 10}
          onPress={() => submit.mutate()}
        />
      </View>
      <Text className={heading}>Your support tickets</Text>
      <LoadState
        loading={tickets.isLoading}
        error={tickets.error}
        retry={() => void tickets.refetch()}
        empty={
          !tickets.isLoading && !tickets.error && !tickets.data?.length
            ? "No support tickets yet."
            : undefined
        }
      />
      {!tickets.error &&
        tickets.data?.map((t) => (
          <View key={t.id} className={`${card} gap-2`}>
            <Text className={heading}>{t.status || "OPEN"}</Text>
            <Text className={body}>{t.complaint}</Text>
            {t.adminResponse && (
              <Text className={body}>Support: {t.adminResponse}</Text>
            )}
            <Text className={body}>
              {new Date(t.createdAt).toLocaleString()}
            </Text>
          </View>
        ))}
    </View>
  );
}
