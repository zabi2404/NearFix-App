import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/context/SessionContext';
import { updateName } from '@/data/user';
import { listServices, listFavourites, toggleFavourite, listBookings, requestBooking, listProviderProfile, setProviderAvailability, type Service } from '@/data/marketplace';
import type { Role } from '@/lib/roles';
import { parseBookingSchedule } from '@/lib/booking';

const money = (price: number) => `PKR ${price.toLocaleString()}`;
const errText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
const heading = 'text-xl font-klarheit-bold text-slate-900 dark:text-white';
const body = 'text-sm text-slate-600 dark:text-slate-300';
const card = 'rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900';
const inputStyle = 'rounded-xl border border-slate-300 p-3 text-slate-900 dark:border-slate-600 dark:text-white';
function Action({ title, onPress, disabled = false, secondary = false }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} className={`rounded-xl px-4 py-3 ${secondary ? 'border border-primary' : 'bg-primary'} ${disabled ? 'opacity-40' : ''}`}><Text className={`text-center font-klarheit-medium ${secondary ? 'text-primary dark:text-teal-300' : 'text-white'}`}>{title}</Text></Pressable>;
}
function LoadState({ loading, error, retry, empty }: { loading: boolean; error?: unknown; retry: () => void; empty?: string }) {
  if (loading) return <ActivityIndicator color="#0F766E" />;
  if (error) return <View className={`${card} gap-3`}><Text accessibilityRole="alert" className="text-red-600 dark:text-red-300">{errText(error)}</Text><Action secondary title="Retry" onPress={retry} /></View>;
  if (empty) return <Text className={`${body} py-5 text-center`}>{empty}</Text>;
  return null;
}
function Discovery({ userId, favouritesOnly, openBooking }: { userId: string; favouritesOnly: boolean; openBooking: (service: Service) => void }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const services = useQuery({ queryKey: ['services', userId], queryFn: listServices });
  const favourites = useQuery({ queryKey: ['favourites', userId], queryFn: () => listFavourites(userId) });
  const toggle = useMutation({ mutationFn: (id: string) => toggleFavourite(userId, id), onSuccess: () => qc.invalidateQueries({ queryKey: ['favourites', userId] }) });
  const saved = new Set(favourites.data?.map((x) => x.providerService) ?? []);
  const q = search.trim().toLowerCase();
  const visible = (services.data ?? []).filter((s) => (!favouritesOnly || saved.has(s.id)) && (!onlineOnly || s.provider?.availabilityStatus === 'ONLINE') && (!q || [s.category, s.description, s.provider?.businessName, s.provider?.serviceArea].some((x) => x?.toLowerCase().includes(q))));
  const loadError = services.error || favourites.error;
  return <View className="gap-3">
    <Text className={heading}>{favouritesOnly ? 'Saved services' : 'Find local help'}</Text>
    <TextInput accessibilityLabel="Search services or area" className={inputStyle} placeholder="Search service or area" placeholderTextColor="#64748B" value={search} onChangeText={setSearch} />
    <Action secondary title={onlineOnly ? 'Show all availability' : 'Only available now'} onPress={() => setOnlineOnly(!onlineOnly)} />
    <LoadState loading={services.isLoading || favourites.isLoading} error={loadError} retry={() => { void services.refetch(); void favourites.refetch(); }} empty={!services.isLoading && !favourites.isLoading && !loadError && !visible.length ? 'No matching services found.' : undefined} />
    {toggle.error && <Text accessibilityRole="alert" className="text-red-600">{errText(toggle.error)}</Text>}
    {!loadError && visible.map((service) => <View key={service.id} className={`${card} gap-2`}>
      {service.imageUrl && <Image source={{ uri: service.imageUrl }} className="h-36 w-full rounded-xl" resizeMode="cover" />}
      <Text className={heading}>{service.category}</Text><Text className={body}>{service.provider?.businessName || 'NearFix provider'} · {service.provider?.serviceArea || 'Area not listed'}</Text>
      <Text className="font-klarheit-medium text-primary dark:text-teal-300">{money(service.price)} · {service.provider?.availabilityStatus}</Text>
      {service.description && <Text className={body}>{service.description}</Text>}
      <Action title={service.provider?.availabilityStatus === 'ONLINE' ? 'Request service' : 'Currently unavailable'} disabled={service.provider?.availabilityStatus !== 'ONLINE' || service.provider?.userId === userId} onPress={() => openBooking(service)} />
      <Action secondary title={saved.has(service.id) ? 'Remove from saved' : 'Save service'} disabled={toggle.isPending || favourites.isLoading} onPress={() => toggle.mutate(service.id)} />
    </View>)}
  </View>;
}
function RequestForm({ service, userId, close, done }: { service: Service; userId: string; close: () => void; done: () => void }) {
  const [location, setLocation] = useState(''); const [description, setDescription] = useState(''); const [date, setDate] = useState(''); const [time, setTime] = useState('');
  const qc = useQueryClient();
  const create = useMutation({ mutationFn: () => {
    const scheduledAt = parseBookingSchedule(date, time);
    return requestBooking(userId, service.id, { location, description, scheduledAt });
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['bookings', userId] }); done(); } });
  return <View className="gap-3"><Text className={heading}>Request {service.category}</Text><Text className={body}>{service.provider?.businessName} · {money(service.price)}</Text>
    <Text className={body}>Date (YYYY-MM-DD)</Text><TextInput accessibilityLabel="Date" className={inputStyle} placeholder="2026-12-30" placeholderTextColor="#64748B" value={date} onChangeText={setDate} />
    <Text className={body}>Time (24-hour HH:MM)</Text><TextInput accessibilityLabel="Time" className={inputStyle} placeholder="14:00" placeholderTextColor="#64748B" value={time} onChangeText={setTime} />
    <Text className={body}>Service address</Text><TextInput accessibilityLabel="Service address" className={inputStyle} placeholder="Address or neighborhood" placeholderTextColor="#64748B" value={location} onChangeText={setLocation} />
    <Text className={body}>Description</Text><TextInput accessibilityLabel="Description" className={inputStyle} multiline placeholder="What do you need fixed?" placeholderTextColor="#64748B" value={description} onChangeText={setDescription} />
    {create.error && <Text accessibilityRole="alert" className="text-red-600">{errText(create.error)}</Text>}
    <Action title={create.isPending ? 'Sending…' : 'Send booking request'} disabled={create.isPending || !date || !time || !location.trim() || !description.trim()} onPress={() => create.mutate()} /><Action secondary title="Back" disabled={create.isPending} onPress={close} />
  </View>;
}
function Bookings({ userId, role }: { userId: string; role: Role }) {
  const bookings = useQuery({ queryKey: ['bookings', userId, role], queryFn: () => listBookings(role, userId) });
  return <View className="gap-3"><Text className={heading}>{role === 'PROVIDER' ? 'Booking requests' : role === 'ADMIN' ? 'Platform bookings' : 'My bookings'}</Text>
    <Action secondary title="Refresh" onPress={() => void bookings.refetch()} disabled={bookings.isFetching} />
    <LoadState loading={bookings.isLoading} error={bookings.error} retry={() => void bookings.refetch()} empty={!bookings.isLoading && !bookings.error && !bookings.data?.length ? 'No bookings yet.' : undefined} />
    {bookings.data?.map((booking) => <View key={booking.id} className={`${card} gap-2`}><Text className={heading}>{booking.provider?.businessName || 'Service request'}</Text><Text className="text-primary dark:text-teal-300 font-klarheit-medium">{booking.status ?? 'PENDING'} · {money(booking.agreedPrice)}</Text><Text className={body}>{booking.scheduledAt ? new Date(booking.scheduledAt).toLocaleString() : 'Date not set'}</Text><Text className={body}>{booking.location}</Text>{booking.description && <Text className={body}>{booking.description}</Text>}{booking.changeStatus === 'PENDING' && <Text className={body}>A change proposal is pending.</Text>}</View>)}
    {role === 'PROVIDER' && <Text className={body}>Booking response and lifecycle actions remain available in the web app until shared server-side transition validation is ready.</Text>}
  </View>;
}
function ProviderHome({ userId }: { userId: string }) {
  const qc = useQueryClient(); const profile = useQuery({ queryKey: ['provider', userId], queryFn: () => listProviderProfile(userId) });
  const update = useMutation({ mutationFn: (status: 'ONLINE' | 'OFFLINE' | 'BUSY') => { if (!profile.data) throw new Error('Provider profile is unavailable.'); return setProviderAvailability(profile.data, status); }, onSuccess: () => qc.invalidateQueries({ queryKey: ['provider', userId] }) });
  return <View className="gap-3"><Text className={heading}>Provider workspace</Text><LoadState loading={profile.isLoading} error={profile.error} retry={() => void profile.refetch()} empty={!profile.isLoading && !profile.error && !profile.data ? 'No provider profile exists. Complete onboarding in the web app.' : undefined} />
    {profile.data && <View className={`${card} gap-3`}><Text className={heading}>{profile.data.businessName || 'Your business'}</Text><Text className={body}>{profile.data.serviceArea} · {profile.data.verificationStatus}</Text><Text className={body}>Availability: {profile.data.availabilityStatus}</Text>{(['ONLINE','OFFLINE','BUSY'] as const).map((status) => <Action key={status} secondary title={status} disabled={update.isPending || profile.data?.availabilityStatus === status || profile.data?.verificationStatus !== 'APPROVED'} onPress={() => update.mutate(status)} />)}{update.error && <Text className="text-red-600">{errText(update.error)}</Text>}</View>}
  </View>;
}
function Profile({ userId, initialName, email, role }: { userId: string; initialName: string; email: string; role: Role }) {
  const { refresh, logout } = useSession(); const qc = useQueryClient(); const [name, setName] = useState(initialName); const [signOutError, setSignOutError] = useState('');
  useEffect(() => setName(initialName), [initialName]);
  const update = useMutation({ mutationFn: () => updateName(userId, name), onSuccess: refresh });
  return <View className="gap-3"><Text className={heading}>Your profile</Text><Text className={body}>{email} · {role}</Text><Text className={body}>Display name</Text><TextInput accessibilityLabel="Display name" className={inputStyle} value={name} onChangeText={setName} maxLength={100} /><Action title={update.isPending ? 'Saving…' : 'Save name'} disabled={update.isPending || !name.trim() || initialName === name.trim()} onPress={() => update.mutate()} />{update.error && <Text className="text-red-600">{errText(update.error)}</Text>}{update.isSuccess && <Text className={body}>Saved.</Text>}<Action secondary title="Sign out" onPress={() => { void logout().then(() => qc.clear()).catch((error) => setSignOutError(errText(error))); }} />{signOutError && <Text className="text-red-600">{signOutError}</Text>}</View>;
}
export default function Workspace() {
  const { profile, role } = useSession(); const [tab, setTab] = useState<'home'|'bookings'|'saved'|'profile'>('home'); const [selected, setSelected] = useState<Service|null>(null);
  if (!profile || !role) return null;
  const tabs = role === 'CUSTOMER' ? (['home','bookings','saved','profile'] as const) : (['home','bookings','profile'] as const);
  return <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
    <View className="border-b border-slate-200 px-5 py-4 dark:border-slate-800"><Text className="text-2xl font-klarheit-bold text-primary dark:text-teal-300">NearFix</Text><Text className={body}>Hello, {profile.name} · {role.toLowerCase()}</Text></View>
    <ScrollView key={`${profile.id}-${role}-${tab}-${selected?.id ?? ''}`} contentContainerClassName="gap-4 p-5 pb-8" keyboardShouldPersistTaps="handled">
      {selected ? <RequestForm service={selected} userId={profile.id} close={() => setSelected(null)} done={() => { setSelected(null); setTab('bookings'); }} /> : tab === 'profile' ? <Profile userId={profile.id} initialName={profile.name} email={profile.email} role={role} /> : tab === 'bookings' ? <Bookings userId={profile.id} role={role} /> : role === 'CUSTOMER' ? <Discovery userId={profile.id} favouritesOnly={tab === 'saved'} openBooking={setSelected} /> : role === 'PROVIDER' ? <ProviderHome userId={profile.id} /> : <View className="gap-3"><Text className={heading}>Administrator</Text><Text className={body}>Review booking activity in the Bookings tab. Provider verification and administrative management remain on the web application for now.</Text><Action title="View bookings" onPress={() => setTab('bookings')} /></View>}
    </ScrollView>
    <View className="flex-row justify-around border-t border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">{tabs.map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: tab === item }} onPress={() => { setSelected(null); setTab(item); }} className="px-3 py-3"><Text className={`capitalize font-klarheit-medium ${tab === item ? 'text-primary dark:text-teal-300' : 'text-slate-500'}`}>{item}</Text></Pressable>)}</View>
  </SafeAreaView>;
}
