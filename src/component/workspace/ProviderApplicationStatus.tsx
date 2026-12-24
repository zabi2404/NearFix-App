import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { listMyApplications } from "@/data/provider";
import { Action, LoadState, body, card, heading } from "./Ui";
export default function ProviderApplicationStatus({
  userId,
}: {
  userId: string;
}) {
  const query = useQuery({
    queryKey: ["provider-applications", userId],
    queryFn: () => listMyApplications(userId),
  });
  return (
    <View className={`${card} gap-3`}>
      <Text className={heading}>Become a provider</Text>
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
        empty={
          !query.isLoading && !query.error && !query.data?.length
            ? "No provider application submitted."
            : undefined
        }
      />
      {!query.error &&
        query.data?.map((application) => (
          <View key={application.id}>
            <Text className={body}>
              {application.businessName} · {application.serviceArea}
            </Text>
            <Text className="font-klarheit-medium text-primary dark:text-teal-300">
              {application.applicationStatus}
            </Text>
          </View>
        ))}
      <Text className={body}>
        Provider identity verification and document submission currently use
        NearFix web.
      </Text>
      <Action
        secondary
        title="Refresh application status"
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      />
    </View>
  );
}
