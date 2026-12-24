import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { listBookings } from "@/data/marketplace";
import { LoadState, body, card, heading, money } from "./Ui";
export default function ProviderSummary({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: ["bookings", userId, "PROVIDER"],
    queryFn: () => listBookings("PROVIDER", userId),
  });
  const rows = query.data ?? [];
  const completed = rows.filter((b) => b.status === "COMPLETED");
  return (
    <View className={`${card} gap-2`}>
      <Text className={heading}>Service activity</Text>
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {!query.isLoading && !query.error && (
        <>
          <Text className={body}>
            Pending: {rows.filter((b) => b.status === "PENDING").length}
          </Text>
          <Text className={body}>
            Accepted / in progress:{" "}
            {
              rows.filter(
                (b) => b.status === "ACCEPTED" || b.status === "IN_PROGRESS",
              ).length
            }
          </Text>
          <Text className={body}>Completed: {completed.length}</Text>
          <Text className={body}>
            Completed booking value:{" "}
            {money(completed.reduce((sum, b) => sum + b.agreedPrice, 0))}. This
            is not a payment or payout balance.
          </Text>
        </>
      )}
    </View>
  );
}
