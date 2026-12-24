import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listMyApplications, submitProviderApplication } from "@/data/provider";
import { testUploadsEnabled, type PickedImage } from "@/lib/uploads";
import {
  Action,
  LoadState,
  body,
  card,
  heading,
  inputStyle,
  errText,
} from "./Ui";
import ImagePickerField from "./ImagePickerField";
export default function ProviderApplicationStatus({
  userId,
}: {
  userId: string;
}) {
  const qc = useQueryClient();
  const key = ["provider-applications", userId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => listMyApplications(userId),
  });
  const [editing, setEditing] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [legalName, setLegalName] = useState("");
  const [cnic, setCnic] = useState("");
  const [selfie, setSelfie] = useState<PickedImage[]>([]);
  const [front, setFront] = useState<PickedImage[]>([]);
  const [back, setBack] = useState<PickedImage[]>([]);
  const submit = useMutation({
    mutationFn: () => {
      if (!selfie[0] || !front[0] || !back[0])
        throw new Error("Choose all three synthetic verification photos.");
      return submitProviderApplication(userId, {
        businessName,
        serviceArea,
        legalName,
        cnic,
        selfie: selfie[0],
        front: front[0],
        back: back[0],
      });
    },
    onSuccess: async () => {
      setEditing(false);
      setCnic("");
      setLegalName("");
      setSelfie([]);
      setFront([]);
      setBack([]);
      await qc.invalidateQueries({ queryKey: key });
    },
  });
  const canApply =
    !!query.data &&
    !query.data.some(
      (x) =>
        x.applicationStatus === "APPROVED" || x.applicationStatus === "PENDING",
    );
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
        query.data?.map((a) => (
          <View key={a.id}>
            <Text className={body}>
              {a.businessName} · {a.serviceArea}
            </Text>
            <Text className="font-klarheit-medium text-primary dark:text-teal-300">
              {a.applicationStatus}
            </Text>
          </View>
        ))}
      <Action
        secondary
        title="Refresh application status"
        disabled={query.isFetching}
        onPress={() => void query.refetch()}
      />
      {!testUploadsEnabled ? (
        <Text className={body}>
          Identity document submission requires an explicitly configured
          synthetic test environment. Do not upload real identity documents.
        </Text>
      ) : canApply && !editing ? (
        <Action
          title="Start provider application"
          onPress={() => setEditing(true)}
        />
      ) : null}
      {editing && testUploadsEnabled && canApply && (
        <View className="gap-2">
          <Text className="text-amber-700 dark:text-amber-200">
            Development rehearsal only. Use synthetic identity details and
            photos; never use a real CNIC.
          </Text>
          <Text className={body}>Business name</Text>
          <TextInput
            accessibilityLabel="Business name"
            className={inputStyle}
            value={businessName}
            onChangeText={setBusinessName}
            maxLength={100}
          />
          <Text className={body}>Service area</Text>
          <TextInput
            accessibilityLabel="Service area"
            className={inputStyle}
            value={serviceArea}
            onChangeText={setServiceArea}
            maxLength={200}
          />
          <Text className={body}>Synthetic legal name</Text>
          <TextInput
            accessibilityLabel="Legal name"
            className={inputStyle}
            value={legalName}
            onChangeText={setLegalName}
            maxLength={100}
          />
          <Text className={body}>13-digit synthetic ID</Text>
          <TextInput
            accessibilityLabel="Test identity number"
            className={inputStyle}
            value={cnic}
            onChangeText={setCnic}
            keyboardType="number-pad"
            maxLength={13}
          />
          <ImagePickerField
            title="Synthetic selfie"
            images={selfie}
            onChange={setSelfie}
            disabled={submit.isPending}
          />
          <ImagePickerField
            title="Synthetic ID front"
            images={front}
            onChange={setFront}
            disabled={submit.isPending}
          />
          <ImagePickerField
            title="Synthetic ID back"
            images={back}
            onChange={setBack}
            disabled={submit.isPending}
          />
          {submit.error && (
            <Text className="text-red-600">{errText(submit.error)}</Text>
          )}
          <Action
            title={submit.isPending ? "Submitting…" : "Submit application"}
            disabled={
              submit.isPending ||
              !businessName.trim() ||
              !serviceArea.trim() ||
              !legalName.trim() ||
              cnic.length !== 13 ||
              !selfie.length ||
              !front.length ||
              !back.length
            }
            onPress={() => submit.mutate()}
          />
          <Action
            secondary
            title="Cancel"
            disabled={submit.isPending}
            onPress={() => {
              setEditing(false);
              setCnic("");
              setLegalName("");
              setSelfie([]);
              setFront([]);
              setBack([]);
            }}
          />
        </View>
      )}
    </View>
  );
}
