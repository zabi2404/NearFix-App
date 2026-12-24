import { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/context/SessionContext";
import { updateName, updateAvatar, changeWorkspace } from "@/data/user";
import {
  listServices,
  listFavourites,
  toggleFavourite,
  requestBooking,
  listProviderProfile,
  setProviderAvailability,
  type Service,
} from "@/data/marketplace";
import type { Role } from "@/lib/roles";
import { parseBookingSchedule } from "@/lib/booking";

import {
  Action,
  LoadState,
  money,
  errText,
  heading,
  body,
  card,
  inputStyle,
} from "@/component/workspace/Ui";
import BookingDesk from "@/component/workspace/BookingDesk";
import ProviderServices, {
  ProviderProfileForm,
} from "@/component/workspace/ProviderServices";
import ProviderApplicationStatus from "@/component/workspace/ProviderApplicationStatus";
import {
  NotificationInbox,
  SupportDesk,
  ProviderReviews,
} from "@/component/workspace/AccountModules";
import ImagePickerField from "@/component/workspace/ImagePickerField";
import { testUploadsEnabled, photoUrl, type PickedImage } from "@/lib/uploads";
import AdminWorkspace from "@/component/workspace/AdminWorkspace";
import ContentBanner from "@/component/workspace/ContentBanner";
import ProviderSummary from "@/component/workspace/ProviderSummary";
function Discovery({
  userId,
  favouritesOnly,
  openBooking,
}: {
  userId: string;
  favouritesOnly: boolean;
  openBooking: (service: Service) => void;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [reviewProvider, setReviewProvider] = useState<string | null>(null);
  const services = useQuery({
    queryKey: ["services", userId],
    queryFn: listServices,
  });
  const favourites = useQuery({
    queryKey: ["favourites", userId],
    queryFn: () => listFavourites(userId),
  });
  const toggle = useMutation({
    mutationFn: (id: string) => toggleFavourite(userId, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["favourites", userId] }),
  });
  const saved = new Set(favourites.data?.map((x) => x.providerService) ?? []);
  const q = search.trim().toLowerCase();
  const visible = (services.data ?? []).filter(
    (s) =>
      (!favouritesOnly || saved.has(s.id)) &&
      (!onlineOnly || s.provider?.availabilityStatus === "ONLINE") &&
      (!q ||
        [
          s.category,
          s.description,
          s.provider?.businessName,
          s.provider?.serviceArea,
        ].some((x) => x?.toLowerCase().includes(q))),
  );
  const loadError = services.error || favourites.error;
  return (
    <View className="gap-3">
      {!favouritesOnly && <ContentBanner userId={userId} />}
      <Text className={heading}>
        {favouritesOnly ? "Saved services" : "Find local help"}
      </Text>
      <TextInput
        accessibilityLabel="Search services or area"
        className={inputStyle}
        placeholder="Search service or area"
        placeholderTextColor="#64748B"
        value={search}
        onChangeText={setSearch}
      />
      <Action
        secondary
        title={onlineOnly ? "Show all availability" : "Only available now"}
        onPress={() => setOnlineOnly(!onlineOnly)}
      />
      <LoadState
        loading={services.isLoading || favourites.isLoading}
        error={loadError}
        retry={() => {
          void services.refetch();
          void favourites.refetch();
        }}
        empty={
          !services.isLoading &&
          !favourites.isLoading &&
          !loadError &&
          !visible.length
            ? "No matching services found."
            : undefined
        }
      />
      {toggle.error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {errText(toggle.error)}
        </Text>
      )}
      {!loadError &&
        visible.map((service) => (
          <View key={service.id} className={`${card} gap-2`}>
            {service.imageUrl && (
              <Image
                source={{ uri: service.imageUrl }}
                className="h-36 w-full rounded-xl"
                resizeMode="cover"
              />
            )}
            <Text className={heading}>{service.category}</Text>
            <Text className={body}>
              {service.provider?.businessName || "NearFix provider"} ·{" "}
              {service.provider?.serviceArea || "Area not listed"}
            </Text>
            <Text className="font-klarheit-medium text-primary dark:text-teal-300">
              {money(service.price)} · {service.provider?.availabilityStatus}
            </Text>
            {service.description && (
              <Text className={body}>{service.description}</Text>
            )}
            <Action
              title={
                service.provider?.availabilityStatus === "ONLINE"
                  ? "Request service"
                  : "Currently unavailable"
              }
              disabled={
                service.provider?.availabilityStatus !== "ONLINE" ||
                service.provider?.userId === userId
              }
              onPress={() => openBooking(service)}
            />
            <Action
              secondary
              title={
                saved.has(service.id) ? "Remove from saved" : "Save service"
              }
              disabled={toggle.isPending || favourites.isLoading}
              onPress={() => toggle.mutate(service.id)}
            />
            {service.provider && (
              <Action
                secondary
                title={
                  reviewProvider === service.provider.id
                    ? "Hide reviews"
                    : "Provider reviews"
                }
                onPress={() =>
                  setReviewProvider(
                    reviewProvider === service.provider!.id
                      ? null
                      : service.provider!.id,
                  )
                }
              />
            )}
            {service.provider && reviewProvider === service.provider.id && (
              <ProviderReviews providerId={service.provider.id} />
            )}
          </View>
        ))}
    </View>
  );
}
function RequestForm({
  service,
  userId,
  close,
  done,
}: {
  service: Service;
  userId: string;
  close: () => void;
  done: () => void;
}) {
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [images, setImages] = useState<PickedImage[]>([]);
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: () => {
      const scheduledAt = parseBookingSchedule(date, time);
      return requestBooking(userId, service.id, {
        location,
        description,
        scheduledAt,
        images,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["bookings", userId] });
      done();
    },
  });
  return (
    <View className="gap-3">
      <Text className={heading}>Request {service.category}</Text>
      <Text className={body}>
        {service.provider?.businessName} · {money(service.price)}
      </Text>
      <Text className={body}>Date (YYYY-MM-DD)</Text>
      <TextInput
        accessibilityLabel="Date"
        className={inputStyle}
        placeholder="2026-12-30"
        placeholderTextColor="#64748B"
        value={date}
        onChangeText={setDate}
      />
      <Text className={body}>Time (24-hour HH:MM)</Text>
      <TextInput
        accessibilityLabel="Time"
        className={inputStyle}
        placeholder="14:00"
        placeholderTextColor="#64748B"
        value={time}
        onChangeText={setTime}
      />
      <Text className={body}>Service address</Text>
      <TextInput
        accessibilityLabel="Service address"
        className={inputStyle}
        placeholder="Address or neighborhood"
        placeholderTextColor="#64748B"
        value={location}
        onChangeText={setLocation}
      />
      <Text className={body}>Description</Text>
      <TextInput
        accessibilityLabel="Description"
        className={inputStyle}
        multiline
        placeholder="What do you need fixed?"
        placeholderTextColor="#64748B"
        value={description}
        onChangeText={setDescription}
      />
      {testUploadsEnabled && (
        <ImagePickerField
          title="Synthetic booking photos (optional)"
          images={images}
          onChange={setImages}
          max={3}
          disabled={create.isPending}
        />
      )}
      {create.error && (
        <Text accessibilityRole="alert" className="text-red-600">
          {errText(create.error)}
        </Text>
      )}
      <Action
        title={create.isPending ? "Sending…" : "Send booking request"}
        disabled={
          create.isPending ||
          !date ||
          !time ||
          !location.trim() ||
          !description.trim()
        }
        onPress={() => create.mutate()}
      />
      <Action
        secondary
        title="Back"
        disabled={create.isPending}
        onPress={close}
      />
    </View>
  );
}
function ProviderHome({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const profile = useQuery({
    queryKey: ["provider", userId],
    queryFn: () => listProviderProfile(userId),
  });
  const update = useMutation({
    mutationFn: (status: "ONLINE" | "OFFLINE" | "BUSY") => {
      if (!profile.data) throw new Error("Provider profile is unavailable.");
      return setProviderAvailability(profile.data, status);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["provider", userId] }),
  });
  return (
    <View className="gap-3">
      <Text className={heading}>Provider workspace</Text>
      <ProviderSummary userId={userId} />
      <LoadState
        loading={profile.isLoading}
        error={profile.error}
        retry={() => void profile.refetch()}
        empty={
          !profile.isLoading && !profile.error && !profile.data
            ? "No provider profile exists. Complete onboarding in the web app."
            : undefined
        }
      />
      {profile.data && (
        <View className={`${card} gap-3`}>
          <Text className={heading}>
            {profile.data.businessName || "Your business"}
          </Text>
          <Text className={body}>
            {profile.data.serviceArea} · {profile.data.verificationStatus}
          </Text>
          <Text className={body}>
            Availability: {profile.data.availabilityStatus}
          </Text>
          {(["ONLINE", "OFFLINE", "BUSY"] as const).map((status) => (
            <Action
              key={status}
              secondary
              title={status}
              disabled={
                update.isPending ||
                profile.data?.availabilityStatus === status ||
                profile.data?.verificationStatus !== "APPROVED"
              }
              onPress={() => update.mutate(status)}
            />
          ))}
          {update.error && (
            <Text className="text-red-600">{errText(update.error)}</Text>
          )}
          <ProviderProfileForm provider={profile.data} userId={userId} />
        </View>
      )}
      {profile.data && (
        <>
          <ProviderServices provider={profile.data} userId={userId} />
          <ProviderReviews providerId={profile.data.id} />
        </>
      )}
    </View>
  );
}
function Profile({
  userId,
  initialName,
  email,
  role,
}: {
  userId: string;
  initialName: string;
  email: string;
  role: Role;
}) {
  const { refresh, logout, profile, groups } = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState(initialName);
  const [signOutError, setSignOutError] = useState("");
  const [images, setImages] = useState<PickedImage[]>([]);
  const imageQuery = useQuery({
    queryKey: ["avatar", userId, profile?.profileImage],
    queryFn: () => photoUrl(profile!.profileImage!),
    enabled: !!profile?.profileImage,
  });
  const avatar = useMutation({
    mutationFn: () => {
      if (!images[0]) throw new Error("Choose a profile photo.");
      return updateAvatar(userId, images[0]);
    },
    onSuccess: async () => {
      setImages([]);
      await refresh();
    },
  });
  const switchRole = useMutation({
    mutationFn: (next: "CUSTOMER" | "PROVIDER") =>
      changeWorkspace(userId, next),
    onSuccess: async () => {
      await refresh();
    },
  });

  useEffect(() => setName(initialName), [initialName]);
  const update = useMutation({
    mutationFn: () => updateName(userId, name),
    onSuccess: () => refresh(),
  });
  return (
    <View className="gap-3">
      <Text className={heading}>Your profile</Text>
      <Text className={body}>
        {email} · {role}
      </Text>
      {imageQuery.data && (
        <Image
          source={{ uri: imageQuery.data }}
          className="h-20 w-20 rounded-full"
        />
      )}
      <ImagePickerField
        title="Profile photo"
        images={images}
        onChange={setImages}
        disabled={avatar.isPending}
      />
      {images.length > 0 && (
        <Action
          title={avatar.isPending ? "Uploading…" : "Save photo"}
          disabled={avatar.isPending}
          onPress={() => avatar.mutate()}
        />
      )}
      {avatar.error && (
        <Text className="text-red-600">{errText(avatar.error)}</Text>
      )}
      {role !== "ADMIN" &&
        (["CUSTOMER", "PROVIDER"] as const)
          .filter((next) => groups.includes(next) && next !== role)
          .map((next) => (
            <Action
              key={next}
              title={`Switch to ${next.toLowerCase()} workspace`}
              secondary
              disabled={switchRole.isPending}
              onPress={() => switchRole.mutate(next)}
            />
          ))}
      <Action
        secondary
        title="Refresh account and permissions"
        onPress={() => void refresh(true)}
      />
      {switchRole.error && (
        <Text className="text-red-600">{errText(switchRole.error)}</Text>
      )}
      <Text className={body}>Display name</Text>
      <TextInput
        accessibilityLabel="Display name"
        className={inputStyle}
        value={name}
        onChangeText={setName}
        maxLength={100}
      />
      <Action
        title={update.isPending ? "Saving…" : "Save name"}
        disabled={
          update.isPending || !name.trim() || initialName === name.trim()
        }
        onPress={() => update.mutate()}
      />
      {update.error && (
        <Text className="text-red-600">{errText(update.error)}</Text>
      )}
      {update.isSuccess && <Text className={body}>Saved.</Text>}
      {role === "CUSTOMER" && <ProviderApplicationStatus userId={userId} />}
      <Action
        secondary
        title="Sign out"
        onPress={() => {
          void logout()
            .then(() => qc.clear())
            .catch((error) => setSignOutError(errText(error)));
        }}
      />
      {signOutError && <Text className="text-red-600">{signOutError}</Text>}
    </View>
  );
}
export default function Workspace() {
  const { profile, role } = useSession();
  const [tab, setTab] = useState<
    "home" | "bookings" | "saved" | "profile" | "inbox" | "support"
  >("home");
  const [selected, setSelected] = useState<Service | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  useEffect(() => {
    setTab("home");
    setSelected(null);
    setSelectedBooking(null);
  }, [profile?.id, role]);
  if (!profile || !role) return null;
  const tabs =
    role === "CUSTOMER"
      ? (["home", "bookings", "saved", "inbox", "support", "profile"] as const)
      : role === "PROVIDER"
        ? (["home", "bookings", "inbox", "support", "profile"] as const)
        : (["home", "bookings", "inbox", "profile"] as const);
  return (
    <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
      <View className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <Text className="text-2xl font-klarheit-bold text-primary dark:text-teal-300">
          NearFix
        </Text>
        <Text className={body}>
          Hello, {profile.name} · {role.toLowerCase()}
        </Text>
      </View>
      <ScrollView
        key={`${profile.id}-${role}-${tab}-${selected?.id ?? ""}`}
        contentContainerClassName="gap-4 p-5 pb-8"
        keyboardShouldPersistTaps="handled"
      >
        {selected ? (
          <RequestForm
            service={selected}
            userId={profile.id}
            close={() => setSelected(null)}
            done={() => {
              setSelected(null);
              setTab("bookings");
            }}
          />
        ) : tab === "profile" ? (
          <Profile
            userId={profile.id}
            initialName={profile.name}
            email={profile.email}
            role={role}
          />
        ) : tab === "bookings" ? (
          <BookingDesk
            key={selectedBooking ?? "all"}
            initialId={selectedBooking}
            userId={profile.id}
            role={role}
          />
        ) : tab === "inbox" ? (
          <NotificationInbox
            userId={profile.id}
            role={role}
            openBooking={(id) => {
              setSelectedBooking(id);
              setTab("bookings");
            }}
          />
        ) : tab === "support" && role !== "ADMIN" ? (
          <SupportDesk userId={profile.id} role={role} />
        ) : role === "CUSTOMER" ? (
          <Discovery
            userId={profile.id}
            favouritesOnly={tab === "saved"}
            openBooking={setSelected}
          />
        ) : role === "PROVIDER" ? (
          <ProviderHome userId={profile.id} />
        ) : (
          <AdminWorkspace
            userId={profile.id}
            openBookings={() => setTab("bookings")}
          />
        )}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="max-h-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        contentContainerClassName="flex-row items-center justify-around p-2"
      >
        {tabs.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === item }}
            onPress={() => {
              setSelected(null);
              setSelectedBooking(null);
              setTab(item);
            }}
            className="px-3 py-3"
          >
            <Text
              className={`capitalize font-klarheit-medium ${tab === item ? "text-primary dark:text-teal-300" : "text-slate-500"}`}
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
