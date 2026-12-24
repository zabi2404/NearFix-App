import { useState } from "react";
import { Alert, Image, Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminSnapshot,
  reviewApplication,
  getApplicationImages,
  setUserStatus,
  adminCategory,
  adminListingVisibility,
  respondTicket,
  requestProviderCorrection,
  adminSendNotification,
  type AdminUser,
} from "@/data/admin";
import { testUploadsEnabled } from "@/lib/uploads";
import type { Ticket } from "@/data/accountModules";
import {
  Action,
  LoadState,
  body,
  card,
  heading,
  inputStyle,
  errText,
  money,
} from "./Ui";
function TicketResponse({
  ticket,
  userId,
  refresh,
}: {
  ticket: Ticket;
  userId: string;
  refresh: () => Promise<void>;
}) {
  const [reply, setReply] = useState(ticket.adminResponse ?? "");
  const [status, setStatus] = useState<"OPEN" | "IN_REVIEW" | "RESOLVED">(
    ticket.status ?? "OPEN",
  );
  const mutation = useMutation({
    mutationFn: () => respondTicket(userId, ticket, status, reply),
    onSuccess: refresh,
    onError: () => void refresh(),
  });
  return (
    <View className={`${card} gap-2`}>
      <Text className={heading}>{ticket.status || "OPEN"}</Text>
      <Text className={body}>{ticket.complaint}</Text>
      <TextInput
        accessibilityLabel="Support reply"
        className={inputStyle}
        multiline
        maxLength={5000}
        value={reply}
        onChangeText={setReply}
      />
      <View className="flex-row flex-wrap gap-2">
        {(["OPEN", "IN_REVIEW", "RESOLVED"] as const).map((x) => (
          <Action
            key={x}
            secondary={x !== status}
            title={x.replace("_", " ")}
            onPress={() => setStatus(x)}
          />
        ))}
      </View>
      {mutation.error && (
        <Text className="text-red-600">{errText(mutation.error)}</Text>
      )}
      <Action
        title="Save support reply"
        disabled={mutation.isPending}
        onPress={() => mutation.mutate()}
      />
    </View>
  );
}
export default function AdminWorkspace({
  userId,
  openBookings,
}: {
  userId: string;
  openBookings: () => void;
}) {
  const qc = useQueryClient();
  const key = ["admin", userId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => adminSnapshot(userId),
  });
  const [tab, setTab] = useState<
    | "overview"
    | "applications"
    | "users"
    | "providers"
    | "categories"
    | "listings"
    | "support"
    | "audit"
  >("overview");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [documentsId, setDocumentsId] = useState<string | null>(null);
  const [noticeUser, setNoticeUser] = useState<AdminUser | null>(null);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: key });
  };
  const change = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: refresh,
    onError: () => void refresh(),
  });
  const images = useQuery({
    queryKey: ["admin-test-documents", userId, documentsId],
    queryFn: () => getApplicationImages(userId, documentsId!),
    enabled: !!documentsId && testUploadsEnabled,
    gcTime: 0,
    staleTime: 0,
  });
  const confirm = (title: string, fn: () => Promise<unknown>) =>
    Alert.alert(title, "Confirm this administrative change?", [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () => change.mutate(fn) },
    ]);
  const q = search.trim().toLowerCase();
  const match = (...parts: (string | null | undefined)[]) =>
    !q || parts.some((x) => x?.toLowerCase().includes(q));
  const data = query.data;
  return (
    <View className="gap-3">
      <Text className={heading}>Administrator</Text>
      <View className="flex-row flex-wrap gap-2">
        {(
          [
            "overview",
            "applications",
            "users",
            "providers",
            "categories",
            "listings",
            "support",
            "audit",
          ] as const
        ).map((item) => (
          <Action
            key={item}
            secondary={tab !== item}
            title={item[0].toUpperCase() + item.slice(1)}
            onPress={() => {
              setTab(item);
              setSearch("");
              setDocumentsId(null);
              setNoticeUser(null);
              change.reset();
            }}
          />
        ))}
      </View>
      <Action
        secondary
        title="Refresh dashboard"
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      />
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {change.error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {errText(change.error)}
        </Text>
      )}
      {data && !query.error && (
        <>
          {tab !== "overview" && (
            <TextInput
              accessibilityLabel={`Search ${tab}`}
              className={inputStyle}
              placeholder="Search"
              placeholderTextColor="#64748B"
              value={search}
              onChangeText={setSearch}
            />
          )}
          {tab === "overview" && (
            <View className={`${card} gap-3`}>
              <Text className={heading}>Platform overview</Text>
              {[
                ["Accounts", data.users.length],
                ["Providers", data.providers.length],
                [
                  "Pending applications",
                  data.applications.filter(
                    (a) => a.applicationStatus === "PENDING",
                  ).length,
                ],
                ["Service listings", data.services.length],
                ["Bookings", data.bookings.length],
                [
                  "Open support",
                  data.tickets.filter((t) => t.status !== "RESOLVED").length,
                ],
              ].map(([label, count]) => (
                <Text key={label} className={body}>
                  {label}: {count}
                </Text>
              ))}
              <Text className={body}>
                Completed booking value:{" "}
                {money(
                  data.bookings
                    .filter((b) => b.status === "COMPLETED")
                    .reduce((sum, b) => sum + b.agreedPrice, 0),
                )}
                . This is service value, not a payment or payout record.
              </Text>
              <Action title="View bookings" onPress={openBookings} />
            </View>
          )}
          {tab === "applications" && (
            <>
              {!testUploadsEnabled && (
                <Text className={body}>
                  Decision and document viewing controls require designated
                  synthetic test configuration.
                </Text>
              )}
              {data.applications
                .filter((a) =>
                  match(a.businessName, a.serviceArea, a.applicationStatus),
                )
                .map((a) => (
                  <View key={a.id} className={`${card} gap-2`}>
                    <Text className={heading}>{a.businessName}</Text>
                    <Text className={body}>
                      {a.serviceArea} · {a.applicationStatus}
                    </Text>
                    {testUploadsEnabled && (
                      <>
                        <Action
                          secondary
                          title={
                            documentsId === a.id
                              ? "Hide synthetic documents"
                              : "Review synthetic documents"
                          }
                          onPress={() =>
                            setDocumentsId(documentsId === a.id ? null : a.id)
                          }
                        />
                        {documentsId === a.id && (
                          <>
                            <LoadState
                              loading={images.isLoading}
                              error={images.error}
                              retry={() => void images.refetch()}
                            />
                            {images.data?.map((uri, i) => (
                              <Image
                                key={i}
                                source={{ uri }}
                                className="h-48 w-full rounded-lg"
                                resizeMode="contain"
                              />
                            ))}
                          </>
                        )}
                        {a.applicationStatus === "PENDING" && (
                          <>
                            <Action
                              title="Approve provider"
                              disabled={change.isPending}
                              onPress={() =>
                                confirm("Approve provider application", () =>
                                  reviewApplication(userId, a, "APPROVED"),
                                )
                              }
                            />
                            <Action
                              secondary
                              title="Reject provider"
                              disabled={change.isPending}
                              onPress={() =>
                                confirm("Reject provider application", () =>
                                  reviewApplication(userId, a, "REJECTED"),
                                )
                              }
                            />
                          </>
                        )}
                      </>
                    )}
                  </View>
                ))}
            </>
          )}
          {tab === "users" &&
            data.users
              .filter((u) => match(u.name, u.email, u.status))
              .map((u) => (
                <View key={u.id} className={`${card} gap-2`}>
                  <Text className={heading}>{u.name}</Text>
                  <Text className={body}>
                    {u.email} · {u.status} · {u.activeRole || "Default"}
                  </Text>
                  {u.id !== userId && (
                    <View className="flex-row flex-wrap gap-2">
                      {(["ACTIVE", "WARNED", "SUSPENDED"] as const)
                        .filter((s) => s !== u.status)
                        .map((s) => (
                          <Action
                            key={s}
                            secondary
                            title={s}
                            disabled={change.isPending}
                            onPress={() =>
                              confirm(`Set ${u.name} to ${s}`, () =>
                                setUserStatus(userId, u, s),
                              )
                            }
                          />
                        ))}
                    </View>
                  )}
                  <Action
                    secondary
                    title="Send account notification"
                    onPress={() => {
                      setNoticeUser(u);
                      setNoticeTitle("");
                      setNoticeBody("");
                    }}
                  />
                  {noticeUser?.id === u.id && (
                    <View className="gap-2">
                      <TextInput
                        accessibilityLabel="Notification title"
                        className={inputStyle}
                        value={noticeTitle}
                        onChangeText={setNoticeTitle}
                        maxLength={100}
                      />
                      <TextInput
                        accessibilityLabel="Notification message"
                        className={inputStyle}
                        value={noticeBody}
                        onChangeText={setNoticeBody}
                        multiline
                        maxLength={1000}
                      />
                      <Action
                        title="Send notification"
                        disabled={
                          change.isPending ||
                          !noticeTitle.trim() ||
                          !noticeBody.trim()
                        }
                        onPress={() =>
                          confirm(
                            `Send notification to ${u.name}`,
                            async () => {
                              await adminSendNotification(
                                userId,
                                u,
                                noticeTitle,
                                noticeBody,
                              );
                              setNoticeUser(null);
                            },
                          )
                        }
                      />
                      <Action
                        secondary
                        title="Cancel"
                        onPress={() => setNoticeUser(null)}
                      />
                    </View>
                  )}
                </View>
              ))}
          {tab === "providers" &&
            data.providers
              .filter((p) =>
                match(p.businessName, p.serviceArea, p.verificationStatus),
              )
              .map((p) => (
                <View key={p.id} className={`${card} gap-2`}>
                  <Text className={heading}>
                    {p.businessName || "Provider"}
                  </Text>
                  <Text className={body}>
                    {p.serviceArea} · {p.verificationStatus} ·{" "}
                    {p.availabilityStatus}
                  </Text>
                  {p.verificationStatus === "APPROVED" && (
                    <Action
                      secondary
                      title="Request verification correction"
                      disabled={change.isPending}
                      onPress={() =>
                        confirm(
                          "Request provider correction and take listing availability offline",
                          () => requestProviderCorrection(userId, p),
                        )
                      }
                    />
                  )}
                </View>
              ))}
          {tab === "categories" && (
            <>
              <TextInput
                accessibilityLabel="New category"
                className={inputStyle}
                value={category}
                onChangeText={setCategory}
                maxLength={80}
              />
              <Action
                title="Add category"
                disabled={!category.trim() || change.isPending}
                onPress={() =>
                  change.mutate(async () => {
                    await adminCategory(userId, category);
                    setCategory("");
                  })
                }
              />
              {data.categories
                .filter((c) => match(c.name))
                .map((c) => (
                  <View key={c.id} className={`${card} gap-2`}>
                    <Text className={heading}>{c.name}</Text>
                    <Action
                      secondary
                      title={
                        c.isActive ? "Disable category" : "Enable category"
                      }
                      disabled={change.isPending}
                      onPress={() =>
                        confirm("Change category visibility", () =>
                          adminCategory(userId, c.name, c),
                        )
                      }
                    />
                  </View>
                ))}
            </>
          )}
          {tab === "listings" &&
            data.services
              .filter((s) => match(s.category, s.provider?.businessName))
              .map((s) => (
                <View key={s.id} className={`${card} gap-2`}>
                  <Text className={heading}>{s.category}</Text>
                  <Text className={body}>
                    {s.provider?.businessName} · {money(s.price)}
                  </Text>
                  <Action
                    secondary
                    title={s.isActive ? "Hide listing" : "Publish listing"}
                    disabled={change.isPending}
                    onPress={() =>
                      confirm("Change listing visibility", () =>
                        adminListingVisibility(userId, s),
                      )
                    }
                  />
                </View>
              ))}
          {tab === "support" &&
            data.tickets
              .filter((t) => match(t.complaint, t.status, t.adminResponse))
              .map((t) => (
                <TicketResponse
                  key={`${t.id}-${t.updatedAt}`}
                  ticket={t}
                  userId={userId}
                  refresh={refresh}
                />
              ))}
          {tab === "audit" &&
            data.audit
              .filter((a) =>
                match(a.actorName, a.action, a.entityName, a.entityType),
              )
              .map((a) => (
                <View key={a.id} className={`${card} gap-1`}>
                  <Text className={heading}>{a.action}</Text>
                  <Text className={body}>
                    {a.actorName} · {a.entityType} · {a.entityName}
                  </Text>
                  <Text className={body}>
                    {new Date(a.createdAt).toLocaleString()}
                  </Text>
                </View>
              ))}
        </>
      )}
    </View>
  );
}
