import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Provider, Service } from "@/data/marketplace";
import {
  changeListingVisibility,
  listCategories,
  listOwnServices,
  pricingTypes,
  saveListing,
  saveProviderProfile,
  type ListingInput,
  type PricingType,
} from "@/data/provider";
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
import ImagePickerField from "./ImagePickerField";
import type { PickedImage } from "@/lib/uploads";
const unitLabels: Record<PricingType, string> = {
  PER_TASK: "Per job",
  PER_HOUR: "Per hour",
  PER_DAY: "Per day",
  PER_PRODUCT: "Per item",
};
function ListingForm({
  initial,
  save,
  close,
  saving,
  error,
}: {
  initial?: Service;
  save: (input: ListingInput) => void;
  close: () => void;
  saving: boolean;
  error?: unknown;
}) {
  const [category, setCategory] = useState(initial?.category ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [pricingType, setPricingType] = useState<PricingType>(
    pricingTypes.includes(initial?.pricingType as PricingType)
      ? (initial!.pricingType as PricingType)
      : "PER_TASK",
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [validation, setValidation] = useState("");
  const [images, setImages] = useState<PickedImage[]>([]);
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: listCategories,
  });
  const submit = () => {
    if (!/^\d+$/.test(price)) {
      setValidation("Enter a whole-number price.");
      return;
    }
    setValidation("");
    save({ category, price: Number(price), pricingType, description, images });
  };
  return (
    <View className={`${card} gap-2`}>
      <Text className={heading}>
        {initial ? "Edit listing" : "Create listing"}
      </Text>
      <Text className={body}>Category</Text>
      {categories.data?.length ? (
        <View className="flex-row flex-wrap gap-2">
          {categories.data.map((x) => (
            <Action
              key={x.id}
              title={x.name}
              secondary={category !== x.name}
              onPress={() => setCategory(x.name)}
            />
          ))}
        </View>
      ) : null}
      <TextInput
        accessibilityLabel="Service category"
        className={inputStyle}
        placeholder="Service category"
        placeholderTextColor="#64748B"
        maxLength={80}
        value={category}
        onChangeText={setCategory}
      />
      <Text className={body}>Price (PKR)</Text>
      <TextInput
        accessibilityLabel="Service price"
        className={inputStyle}
        keyboardType="number-pad"
        value={price}
        onChangeText={setPrice}
      />
      <Text className={body}>Pricing unit</Text>
      <View className="flex-row flex-wrap gap-2">
        {pricingTypes.map((x) => (
          <Action
            key={x}
            title={unitLabels[x]}
            secondary={pricingType !== x}
            onPress={() => setPricingType(x)}
          />
        ))}
      </View>
      <Text className={body}>Description</Text>
      <TextInput
        accessibilityLabel="Service description"
        className={inputStyle}
        multiline
        maxLength={2000}
        value={description}
        onChangeText={setDescription}
      />
      <ImagePickerField
        title="Add service photos"
        images={images}
        onChange={setImages}
        max={Math.min(
          4,
          Math.max(0, 8 - (initial?.ProductImages?.length ?? 0)),
        )}
        disabled={saving}
      />
      {initial?.ProductImages?.length ? (
        <Text className={body}>Existing service photos will be preserved.</Text>
      ) : null}
      {(!!validation || !!error) && (
        <Text className="text-red-600">{validation || errText(error)}</Text>
      )}
      <Action
        title={saving ? "Saving…" : "Save listing"}
        disabled={saving || !category.trim() || !price.trim()}
        onPress={submit}
      />
      <Action secondary title="Back" disabled={saving} onPress={close} />
    </View>
  );
}
export function ProviderProfileForm({
  provider,
  userId,
}: {
  provider: Provider;
  userId: string;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [businessName, setBusinessName] = useState(provider.businessName ?? "");
  const [serviceArea, setServiceArea] = useState(provider.serviceArea ?? "");
  const [bio, setBio] = useState(provider.bio ?? "");
  const [experience, setExperience] = useState(provider.experience ?? "");
  const save = useMutation({
    mutationFn: () =>
      saveProviderProfile(userId, {
        businessName,
        serviceArea,
        bio,
        experience,
      }),
    onSuccess: async () => {
      setEditing(false);
      await qc.invalidateQueries({ queryKey: ["provider", userId] });
    },
  });
  if (!editing)
    return (
      <Action
        secondary
        title="Edit business profile"
        disabled={provider.verificationStatus !== "APPROVED"}
        onPress={() => {
          setBusinessName(provider.businessName ?? "");
          setServiceArea(provider.serviceArea ?? "");
          setBio(provider.bio ?? "");
          setExperience(provider.experience ?? "");
          save.reset();
          setEditing(true);
        }}
      />
    );
  return (
    <View className="gap-2">
      <Text className={body}>Business name</Text>
      <TextInput
        accessibilityLabel="Business name"
        className={inputStyle}
        maxLength={100}
        value={businessName}
        onChangeText={setBusinessName}
      />
      <Text className={body}>Service area</Text>
      <TextInput
        accessibilityLabel="Service area"
        className={inputStyle}
        maxLength={200}
        value={serviceArea}
        onChangeText={setServiceArea}
      />
      <Text className={body}>Experience</Text>
      <TextInput
        accessibilityLabel="Experience"
        className={inputStyle}
        maxLength={100}
        value={experience}
        onChangeText={setExperience}
      />
      <Text className={body}>Bio</Text>
      <TextInput
        accessibilityLabel="Bio"
        className={inputStyle}
        multiline
        maxLength={2000}
        value={bio}
        onChangeText={setBio}
      />
      {save.error && (
        <Text className="text-red-600">{errText(save.error)}</Text>
      )}
      <Action
        title={save.isPending ? "Saving…" : "Save business profile"}
        disabled={save.isPending || !businessName.trim() || !serviceArea.trim()}
        onPress={() => save.mutate()}
      />
      <Action
        secondary
        title="Cancel edit"
        disabled={save.isPending}
        onPress={() => setEditing(false)}
      />
    </View>
  );
}
export default function ProviderServices({
  provider,
  userId,
}: {
  provider: Provider;
  userId: string;
}) {
  const qc = useQueryClient();
  const key = ["provider-services", userId, provider.id];
  const query = useQuery({
    queryKey: key,
    queryFn: () => listOwnServices(userId, provider.id),
    enabled: provider.verificationStatus === "APPROVED",
  });
  const [form, setForm] = useState<"new" | Service | null>(null);
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: key }),
      qc.invalidateQueries({ queryKey: ["services"] }),
    ]);
  };
  const save = useMutation({
    mutationFn: (input: ListingInput) =>
      saveListing(userId, input, form && form !== "new" ? form : undefined),
    onSuccess: async () => {
      setForm(null);
      await refresh();
    },
  });
  const visibility = useMutation({
    mutationFn: (listing: Service) => changeListingVisibility(userId, listing),
    onSuccess: refresh,
    onError: () => {
      void query.refetch();
    },
  });
  if (provider.verificationStatus !== "APPROVED")
    return (
      <Text className={body}>
        Your provider profile must be approved to manage listings.
      </Text>
    );
  if (form)
    return (
      <ListingForm
        key={form === "new" ? "new" : form.id}
        initial={form === "new" ? undefined : form}
        saving={save.isPending}
        error={save.error}
        save={(input) => save.mutate(input)}
        close={() => {
          save.reset();
          setForm(null);
        }}
      />
    );
  return (
    <View className="gap-3">
      <Text className={heading}>Your service listings</Text>
      <Action
        title="Create listing"
        onPress={() => {
          save.reset();
          setForm("new");
        }}
      />
      <LoadState
        loading={query.isLoading}
        error={query.error}
        retry={() => void query.refetch()}
        empty={
          !query.isLoading && !query.error && !query.data?.length
            ? "You haven’t created any service listings yet."
            : undefined
        }
      />
      {visibility.error && (
        <Text className="text-red-600">{errText(visibility.error)}</Text>
      )}
      {!query.error &&
        query.data?.map((listing) => (
          <View key={listing.id} className={`${card} gap-2`}>
            <Text className={heading}>{listing.category}</Text>
            <Text className={body}>
              {money(listing.price)} · {listing.isActive ? "Active" : "Hidden"}
            </Text>
            {listing.description && (
              <Text className={body}>{listing.description}</Text>
            )}
            <Action
              secondary
              title="Edit listing"
              disabled={visibility.isPending}
              onPress={() => {
                save.reset();
                setForm(listing);
              }}
            />
            <Action
              secondary
              title={listing.isActive ? "Hide listing" : "Publish listing"}
              disabled={visibility.isPending}
              onPress={() => visibility.mutate(listing)}
            />
          </View>
        ))}
    </View>
  );
}
