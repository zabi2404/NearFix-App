import { Image, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { listPublishedContent } from "@/data/content";
import { body, card, heading } from "./Ui";
export default function ContentBanner({ userId }: { userId: string }) {
  const content = useQuery({
    queryKey: ["published-content", userId],
    queryFn: () => listPublishedContent(userId),
  });
  return (
    <View className="gap-2">
      {(content.data ?? []).slice(0, 3).map((c) => (
        <View key={c.id} className={`${card} gap-2`}>
          {c.imageUrl && (
            <Image
              source={{ uri: c.imageUrl }}
              className="h-40 w-full rounded-lg"
              resizeMode="cover"
            />
          )}
          <Text className={heading}>{c.title}</Text>
          {c.summary && <Text className={body}>{c.summary}</Text>}
        </View>
      ))}
    </View>
  );
}
