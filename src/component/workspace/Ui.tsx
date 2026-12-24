import { ActivityIndicator, Pressable, Text, View } from "react-native";
export const money = (price: number) => `PKR ${price.toLocaleString()}`;
export const errText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
export const heading =
  "text-xl font-klarheit-bold text-slate-900 dark:text-white";
export const body = "text-sm text-slate-600 dark:text-slate-300";
export const card =
  "rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900";
export const inputStyle =
  "rounded-xl border border-slate-300 p-3 text-slate-900 dark:border-slate-600 dark:text-white";
export function Action({
  title,
  onPress,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`rounded-xl px-4 py-3 ${secondary ? "border border-primary" : "bg-primary"} ${disabled ? "opacity-40" : ""}`}
    >
      <Text
        className={`text-center font-klarheit-medium ${secondary ? "text-primary dark:text-teal-300" : "text-white"}`}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function LoadState({
  loading,
  error,
  retry,
  empty,
}: {
  loading: boolean;
  error?: unknown;
  retry: () => void;
  empty?: string;
}) {
  if (loading) return <ActivityIndicator color="#0F766E" />;
  if (error)
    return (
      <View className={`${card} gap-3`}>
        <Text
          accessibilityRole="alert"
          className="text-red-600 dark:text-red-300"
        >
          {errText(error)}
        </Text>
        <Action secondary title="Retry" onPress={retry} />
      </View>
    );
  if (empty) return <Text className={`${body} py-5 text-center`}>{empty}</Text>;
  return null;
}
