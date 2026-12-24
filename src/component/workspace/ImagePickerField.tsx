import { useState } from "react";
import { Image, Text, View } from "react-native";
import { pickImages, type PickedImage } from "@/lib/uploads";
import { Action, body, errText } from "./Ui";
export default function ImagePickerField({
  title,
  images,
  onChange,
  max = 1,
  disabled = false,
}: {
  title: string;
  images: PickedImage[];
  onChange: (items: PickedImage[]) => void;
  max?: number;
  disabled?: boolean;
}) {
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const pick = async () => {
    setPicking(true);
    setError("");
    try {
      const items = await pickImages(max - images.length);
      if (items.length) onChange([...images, ...items].slice(0, max));
    } catch (e) {
      setError(errText(e));
    } finally {
      setPicking(false);
    }
  };
  return (
    <View className="gap-2">
      <Text className={body}>{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {images.map((image, index) => (
          <View key={`${image.uri}-${index}`} className="gap-1">
            <Image
              source={{ uri: image.uri }}
              className="h-20 w-24 rounded-lg"
              resizeMode="cover"
            />
            <Action
              secondary
              title="Remove"
              disabled={disabled}
              onPress={() => onChange(images.filter((_, i) => i !== index))}
            />
          </View>
        ))}
      </View>
      {images.length < max && (
        <Action
          secondary
          title={picking ? "Opening…" : "Choose photo"}
          disabled={disabled || picking}
          onPress={() => void pick()}
        />
      )}{" "}
      {!!error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {error}
        </Text>
      )}
    </View>
  );
}
