import { useState } from "react";
import { Alert, Text, TextInput, View, Image } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Role } from "@/lib/roles";
import {
  availableActions,
  type BookingAction,
  type ParticipantRole,
  type Proposal,
} from "@/lib/bookingLifecycle";
import { parseBookingSchedule } from "@/lib/booking";
import { listBookings, type Booking } from "@/data/marketplace";
import {
  listMessages,
  performBookingAction,
  sendMessage,
} from "@/data/bookingActions";
import {
  Action,
  LoadState,
  body,
  card,
  errText,
  heading,
  inputStyle,
  money,
} from "./Ui";
import { ReviewPanel } from "./AccountModules";
import { testUploadsEnabled, photoUrl } from "@/lib/uploads";
function BookingPhotos({
  booking,
  userId,
}: {
  booking: Booking;
  userId: string;
}) {
  const paths = (booking.photos ?? []).filter(
    (p): p is string => !!p && p.startsWith("booking-attachments/"),
  );
  const query = useQuery({
    queryKey: ["booking-photos", userId, booking.id, paths.join(",")],
    queryFn: () => Promise.all(paths.map(photoUrl)),
    enabled: testUploadsEnabled && paths.length > 0,
    gcTime: 0,
  });
  if (!testUploadsEnabled || !paths.length) return null;
  return (
    <View className="gap-2">
      <Text className={body}>Synthetic booking attachments</Text>
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.data?.map((uri, index) => (
        <Image
          key={index}
          source={{ uri }}
          className="h-32 w-full rounded-xl"
          resizeMode="contain"
        />
      ))}
    </View>
  );
}
const labels: Record<BookingAction, string> = {
  PROPOSE: "Propose changes",
  APPROVE: "Allow changes",
  REJECT: "Reject changes",
  ACCEPT: "Accept booking",
  DECLINE: "Decline booking",
  ARRIVE: "Mark arrived",
  START: "Start service",
  COMPLETE: "Mark completed",
  CANCEL: "Cancel booking",
};
const statuses = [
  "ALL",
  "PENDING",
  "ACCEPTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELED",
] as const;
const displayDate = (date?: string | null) =>
  date ? new Date(date).toLocaleString() : "Not scheduled";
function ProposalForm({
  booking,
  saving,
  save,
  close,
  error,
}: {
  booking: Booking;
  saving: boolean;
  save: (proposal: Proposal) => void;
  close: () => void;
  error?: unknown;
}) {
  const local = booking.scheduledAt
    ? new Date(booking.scheduledAt)
    : new Date();
  const formatted = Number.isFinite(local.getTime())
    ? new Date(
        local.getTime() - local.getTimezoneOffset() * 60000,
      ).toISOString()
    : "";
  const [date, setDate] = useState(formatted.slice(0, 10));
  const [time, setTime] = useState(formatted.slice(11, 16));
  const [location, setLocation] = useState(booking.location);
  const [price, setPrice] = useState(String(booking.agreedPrice));
  const [note, setNote] = useState("");
  const [validation, setValidation] = useState("");
  const submit = () => {
    try {
      if (!/^\d+$/.test(price)) throw new Error("Enter a whole-number price.");
      save({
        scheduledAt: parseBookingSchedule(date, time),
        location,
        price: Number(price),
        note,
      });
      setValidation("");
    } catch (e) {
      setValidation(errText(e));
    }
  };
  return (
    <View className={`${card} gap-2`}>
      <Text className={heading}>Propose new terms</Text>
      <Text className={body}>
        The original terms stay unchanged until the customer approves.
      </Text>
      <Text className={body}>Date (YYYY-MM-DD)</Text>
      <TextInput
        accessibilityLabel="Proposed date"
        className={inputStyle}
        value={date}
        onChangeText={setDate}
      />
      <Text className={body}>Time (HH:MM)</Text>
      <TextInput
        accessibilityLabel="Proposed time"
        className={inputStyle}
        value={time}
        onChangeText={setTime}
      />
      <Text className={body}>Location</Text>
      <TextInput
        accessibilityLabel="Proposed location"
        className={inputStyle}
        value={location}
        onChangeText={setLocation}
      />
      <Text className={body}>Price (PKR)</Text>
      <TextInput
        accessibilityLabel="Proposed price"
        className={inputStyle}
        keyboardType="number-pad"
        value={price}
        onChangeText={setPrice}
      />
      <Text className={body}>Note</Text>
      <TextInput
        accessibilityLabel="Proposal note"
        className={inputStyle}
        multiline
        maxLength={1000}
        value={note}
        onChangeText={setNote}
      />
      {(!!validation || !!error) && (
        <Text accessibilityRole="alert" className="text-red-600">
          {validation || errText(error)}
        </Text>
      )}
      <Action
        title={saving ? "Sending…" : "Send proposal"}
        disabled={saving || !location.trim() || !price.trim()}
        onPress={submit}
      />
      <Action secondary title="Back" disabled={saving} onPress={close} />
    </View>
  );
}
function Conversation({
  booking,
  role,
  userId,
  close,
}: {
  booking: Booking;
  role: ParticipantRole;
  userId: string;
  close: () => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const key = ["messages", userId, booking.id];
  const messages = useQuery({
    queryKey: key,
    queryFn: () => listMessages(booking.id, userId, role),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
  const send = useMutation({
    mutationFn: () => sendMessage(booking.id, userId, role, text),
    onSuccess: async () => {
      setText("");
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  return (
    <View className="gap-3">
      <Action secondary title="Back to booking" onPress={close} />
      <Text className={heading}>
        {role === "PROVIDER"
          ? booking.user?.name || "Customer"
          : booking.provider?.businessName || "Provider"}
      </Text>
      <Text className={body}>Booking conversation</Text>
      <LoadState
        loading={messages.isLoading}
        error={messages.error}
        retry={() => void messages.refetch()}
        empty={
          !messages.isLoading && !messages.error && !messages.data?.length
            ? "Start the conversation."
            : undefined
        }
      />
      {!messages.error &&
        messages.data?.map((msg) => (
          <View
            key={msg.id}
            className={`max-w-[85%] rounded-2xl p-3 ${msg.senderId === userId ? "self-end bg-primary" : "self-start bg-slate-200 dark:bg-slate-800"}`}
          >
            <Text
              className={
                msg.senderId === userId
                  ? "text-white"
                  : "text-slate-900 dark:text-white"
              }
            >
              {msg.message}
            </Text>
            <Text
              className={`mt-1 text-xs ${msg.senderId === userId ? "text-white/80" : "text-slate-600 dark:text-slate-300"}`}
            >
              {displayDate(msg.createdAt)}
            </Text>
          </View>
        ))}
      <TextInput
        accessibilityLabel="Message"
        className={inputStyle}
        placeholder="Write a message"
        placeholderTextColor="#64748B"
        multiline
        maxLength={2000}
        value={text}
        editable={!send.isPending}
        onChangeText={setText}
      />
      {send.error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {errText(send.error)}
        </Text>
      )}
      <Action
        title={send.isPending ? "Sending…" : "Send message"}
        disabled={send.isPending || !text.trim() || !!messages.error}
        onPress={() => send.mutate()}
      />
    </View>
  );
}
export default function BookingDesk({
  userId,
  role,
  initialId,
}: {
  userId: string;
  role: Role;
  initialId?: string | null;
}) {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<(typeof statuses)[number]>("ALL");
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const [mode, setMode] = useState<"details" | "proposal" | "chat">("details");
  const [proposalSnapshot, setProposalSnapshot] = useState<Booking | null>(
    null,
  );
  const queryKey = ["bookings", userId, role];
  const query = useQuery({
    queryKey,
    queryFn: () => listBookings(role, userId),
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });
  const booking = query.data?.find((b) => b.id === selected);
  const participantRole = role === "ADMIN" ? null : role;
  const action = useMutation({
    mutationFn: ({
      snapshot,
      kind,
      proposal,
    }: {
      snapshot: Booking;
      kind: BookingAction;
      proposal?: Proposal;
    }) => {
      if (!participantRole)
        throw new Error(
          "Admins cannot act on behalf of either booking participant.",
        );
      return performBookingAction(
        snapshot,
        participantRole,
        userId,
        kind,
        proposal,
      );
    },
    onSuccess: async () => {
      setMode("details");
      await qc.invalidateQueries({ queryKey });
    },
    onError: () => {
      void query.refetch();
    },
  });
  const act = (snapshot: Booking, kind: BookingAction) => {
    if (kind === "PROPOSE") {
      action.reset();
      setProposalSnapshot(snapshot);
      setMode("proposal");
      return;
    }
    // Keep confirmation on-screen for consequential booking status changes.
    if (
      kind === "DECLINE" ||
      kind === "CANCEL" ||
      kind === "COMPLETE" ||
      kind === "APPROVE"
    )
      Alert.alert(labels[kind], `Confirm ${labels[kind].toLowerCase()}?`, [
        { text: "Back", style: "cancel" },
        { text: "Confirm", onPress: () => action.mutate({ snapshot, kind }) },
      ]);
    else action.mutate({ snapshot, kind });
  };
  if (booking && participantRole && mode === "chat")
    return (
      <Conversation
        booking={booking}
        role={participantRole}
        userId={userId}
        close={() => setMode("details")}
      />
    );
  if (booking && participantRole && mode === "proposal" && proposalSnapshot)
    return (
      <ProposalForm
        key={proposalSnapshot.id}
        booking={proposalSnapshot}
        saving={action.isPending}
        error={action.error}
        save={(proposal) =>
          action.mutate({
            snapshot: proposalSnapshot,
            kind: "PROPOSE",
            proposal,
          })
        }
        close={() => {
          action.reset();
          setMode("details");
        }}
      />
    );
  if (booking) {
    const options = availableActions(booking, role, userId);
    return (
      <View className="gap-3">
        <Action
          secondary
          title="All bookings"
          onPress={() => {
            setSelected(null);
            action.reset();
          }}
        />
        <Text className={heading}>
          {booking.provider?.businessName || "Service request"}
        </Text>
        <View className={`${card} gap-2`}>
          <Text className={heading}>
            {booking.status ?? "PENDING"} · {money(booking.agreedPrice)}
          </Text>
          <Text className={body}>
            Customer: {booking.user?.name || "Customer"}
          </Text>
          <Text className={body}>Date: {displayDate(booking.scheduledAt)}</Text>
          <Text className={body}>Location: {booking.location}</Text>
          <Text className={body}>
            {booking.description || "No description"}
          </Text>
          {booking.arrivedAt && (
            <Text className={body}>
              Arrived: {displayDate(booking.arrivedAt)}
            </Text>
          )}
          {booking.canceledReason && (
            <Text className={body}>{booking.canceledReason}</Text>
          )}
        </View>
        {booking.changeStatus === "PENDING" && (
          <View className={`${card} gap-2`}>
            <Text className={heading}>
              Proposed changes{" "}
              {role === "PROVIDER" ? "(awaiting customer)" : ""}
            </Text>
            <Text className={body}>
              Date:{" "}
              {displayDate(booking.proposedScheduledAt ?? booking.scheduledAt)}
            </Text>
            <Text className={body}>
              Location: {booking.proposedLocation ?? booking.location}
            </Text>
            <Text className={body}>
              Price: {money(booking.proposedPrice ?? booking.agreedPrice)}
            </Text>
            {booking.proposalNote && (
              <Text className={body}>{booking.proposalNote}</Text>
            )}
          </View>
        )}
        {participantRole && <BookingPhotos booking={booking} userId={userId} />}
        {booking.changeStatus === "REJECTED" && (
          <Text className={body}>
            The proposed changes were rejected. The original terms remain
            unchanged.
          </Text>
        )}
        {(action.error || query.error) && (
          <Text accessibilityRole="alert" className="text-red-600">
            {errText(action.error || query.error)}
          </Text>
        )}
        {participantRole && (
          <Action
            secondary
            title="Message"
            disabled={action.isPending}
            onPress={() => setMode("chat")}
          />
        )}
        {role === "CUSTOMER" && booking.status === "COMPLETED" && (
          <ReviewPanel booking={booking} userId={userId} />
        )}
        {options.map((kind) => (
          <Action
            key={kind}
            title={labels[kind]}
            secondary={["DECLINE", "CANCEL", "REJECT", "PROPOSE"].includes(
              kind,
            )}
            disabled={action.isPending || !!query.error}
            onPress={() => act(booking, kind)}
          />
        ))}
        <Action
          secondary
          title="Refresh booking"
          disabled={query.isFetching}
          onPress={() => void query.refetch()}
        />
      </View>
    );
  }
  const visible = (query.data ?? []).filter(
    (b) => filter === "ALL" || (b.status ?? "PENDING") === filter,
  );
  return (
    <View className="gap-3">
      <Text className={heading}>
        {role === "PROVIDER"
          ? "Booking requests"
          : role === "ADMIN"
            ? "Platform bookings"
            : "My bookings"}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {statuses.map((status) => (
          <Action
            key={status}
            secondary={filter !== status}
            title={status.replace("_", " ")}
            onPress={() => setFilter(status)}
          />
        ))}
      </View>
      <Action
        secondary
        title="Refresh"
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      />
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
        empty={
          !query.isLoading && !query.error && !visible.length
            ? "No matching bookings."
            : undefined
        }
      />
      {!query.error &&
        visible.map((b) => (
          <View key={b.id} className={`${card} gap-2`}>
            <Text className={heading}>
              {role === "PROVIDER"
                ? b.user?.name || "Customer"
                : b.provider?.businessName || "Service request"}
            </Text>
            <Text className={body}>
              {b.status ?? "PENDING"} · {money(b.agreedPrice)} ·{" "}
              {displayDate(b.scheduledAt)}
            </Text>
            <Text className={body}>{b.location}</Text>
            {b.changeStatus === "PENDING" && (
              <Text className={body}>Change proposal pending</Text>
            )}
            <Action
              secondary
              title="View booking"
              onPress={() => {
                setSelected(b.id);
                setMode("details");
                action.reset();
              }}
            />
          </View>
        ))}
    </View>
  );
}
