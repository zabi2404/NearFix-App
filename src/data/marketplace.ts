import { uploadPhoto, type PickedImage } from "@/lib/uploads";
import { getCurrentUser, fetchAuthSession } from "aws-amplify/auth";
import { verifiedRoles } from "@/lib/roles";
import { gql, listAll } from "@/lib/amplify";
import type { Role } from "@/lib/roles";
import { getUrl } from "aws-amplify/storage";

export type Provider = {
  id: string;
  userId: string;
  updatedAt?: string;
  businessName?: string | null;
  bio?: string | null;
  experience?: string | null;
  serviceArea?: string | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED" | "CHANGE_REQUESTED";
  availabilityStatus: "ONLINE" | "OFFLINE" | "BUSY";
};
export type Service = {
  id: string;
  providerId: string;
  category: string;
  description?: string | null;
  price: number;
  pricingType?: string | null;
  isActive?: boolean | null;
  updatedAt?: string;
  ProductImages?: (string | null)[] | null;
  provider?: Provider | null;
  imageUrl?: string;
};
export const providerFields =
  "id userId businessName bio experience serviceArea verificationStatus availabilityStatus updatedAt";
export const serviceFields = `id providerId category description price pricingType isActive updatedAt ProductImages provider { ${providerFields} }`;
export async function listServices() {
  const items = await listAll<Service>(
    `query Services($filter: ModelProviderServiceFilterInput, $limit: Int, $nextToken: String) { listProviderServices(filter: $filter, limit: $limit, nextToken: $nextToken) { items { ${serviceFields} } nextToken } }`,
    "listProviderServices",
    { isActive: { eq: true } },
  );
  const verified = items.filter(
    (service) =>
      service.isActive && service.provider?.verificationStatus === "APPROVED",
  );
  return Promise.all(
    verified.map(async (service) => {
      const image = service.ProductImages?.find(Boolean);
      if (!image) return service;
      try {
        return {
          ...service,
          imageUrl: /^https?:\/\//i.test(image)
            ? image
            : (await getUrl({ path: image })).url.toString(),
        };
      } catch {
        return service;
      }
    }),
  );
}
export async function listProviderProfile(userId: string) {
  const items = await listAll<Provider>(
    `query Providers($filter: ModelNearFixProviderFilterInput, $limit: Int, $nextToken: String) { listNearFixProviders(filter: $filter, limit: $limit, nextToken: $nextToken) { items { ${providerFields} } nextToken } }`,
    "listNearFixProviders",
    { userId: { eq: userId } },
  );
  return items.find((provider) => provider.userId === userId) ?? null;
}
export async function setProviderAvailability(
  provider: Provider,
  status: Provider["availabilityStatus"],
) {
  if (provider.verificationStatus !== "APPROVED")
    throw new Error("Your provider account must be approved first.");
  const result = await gql<{ updateMyProviderProfile: Provider | null }>(
    `mutation SetAvailability($businessName: String!, $serviceArea: String!, $availabilityStatus: AvailabilityStatus, $bio: String, $experience: String) { updateMyProviderProfile(businessName: $businessName, serviceArea: $serviceArea, availabilityStatus: $availabilityStatus, bio: $bio, experience: $experience) { ${providerFields} } }`,
    {
      businessName: provider.businessName ?? "",
      serviceArea: provider.serviceArea ?? "",
      availabilityStatus: status,
      bio: provider.bio,
      experience: provider.experience,
    },
  );
  if (!result.updateMyProviderProfile)
    throw new Error("Availability was not updated.");
  return result.updateMyProviderProfile;
}
export type Favourite = {
  id: string;
  userId: string;
  providerService?: string | null;
};
export async function listFavourites(userId: string) {
  return listAll<Favourite>(
    "query Favourites($filter: ModelFavouriteFilterInput, $limit: Int, $nextToken: String) { listFavourites(filter: $filter, limit: $limit, nextToken: $nextToken) { items { id userId providerService } nextToken } }",
    "listFavourites",
    { userId: { eq: userId } },
  );
}
export async function toggleFavourite(userId: string, serviceId: string) {
  const records = (await listFavourites(userId)).filter(
    (row) => row.providerService === serviceId,
  );
  if (records.length) {
    for (const record of records)
      await gql(
        "mutation DeleteFavourite($input: DeleteFavouriteInput!) { deleteFavourite(input: $input) { id } }",
        { input: { id: record.id } },
      );
  } else {
    await gql(
      "mutation SaveFavourite($input: CreateFavouriteInput!) { createFavourite(input: $input) { id } }",
      { input: { userId, providerService: serviceId } },
    );
  }
}
export type Booking = {
  id: string;
  userId: string;
  providerUserId: string;
  providerId: string;
  providerServiceId: string;
  description?: string | null;
  location: string;
  scheduledAt?: string | null;
  agreedPrice: number;
  status?: string | null;
  changeStatus: string;
  createdAt: string;
  updatedAt: string;
  arrivedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  proposedScheduledAt?: string | null;
  proposedLocation?: string | null;
  proposedPrice?: number | null;
  proposalNote?: string | null;
  canceledReason?: string | null;
  photos?: (string | null)[] | null;
  user?: { name?: string | null } | null;
  provider?: { businessName?: string | null } | null;
};
export const bookingFields =
  "id userId providerUserId providerId providerServiceId description location scheduledAt agreedPrice status changeStatus createdAt updatedAt arrivedAt startedAt completedAt photos proposedScheduledAt proposedLocation proposedPrice proposalNote canceledReason provider { businessName } user { name }";
export async function listBookings(role: Role, userId: string) {
  const filter =
    role === "ADMIN"
      ? undefined
      : role === "PROVIDER"
        ? { providerUserId: { eq: userId } }
        : { userId: { eq: userId } };
  const records = await listAll<Booking>(
    `query Bookings($filter: ModelBookingFilterInput, $limit: Int, $nextToken: String) { listBookings(filter: $filter, limit: $limit, nextToken: $nextToken) { items { ${bookingFields} } nextToken } }`,
    "listBookings",
    filter,
  );
  return records
    .filter(
      (item) =>
        role === "ADMIN" ||
        (role === "PROVIDER"
          ? item.providerUserId === userId
          : item.userId === userId),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function requestBooking(
  userId: string,
  serviceId: string,
  input: {
    location: string;
    description: string;
    scheduledAt: string;
    images?: PickedImage[];
  },
) {
  const [account, session] = await Promise.all([
    getCurrentUser(),
    fetchAuthSession(),
  ]);
  if (
    account.userId !== userId ||
    !verifiedRoles(session.tokens?.idToken?.payload["cognito:groups"]).includes(
      "CUSTOMER",
    )
  )
    throw new Error("Customer authorization required.");
  const { getProviderService: service } = await gql<{
    getProviderService: Service | null;
  }>(
    `query Service($id: ID!) { getProviderService(id: $id) { ${serviceFields} } }`,
    { id: serviceId },
  );
  if (
    !service?.isActive ||
    !service.provider ||
    service.provider.verificationStatus !== "APPROVED" ||
    service.provider.availabilityStatus !== "ONLINE"
  )
    throw new Error("This provider is no longer available.");
  if (service.provider.userId === userId)
    throw new Error("You cannot book your own service.");
  if (
    !input.location.trim() ||
    !input.description.trim() ||
    !Number.isFinite(Date.parse(input.scheduledAt)) ||
    new Date(input.scheduledAt).getTime() <= Date.now()
  )
    throw new Error("Enter a future date, location and service description.");
  if ((input.images?.length ?? 0) > 3)
    throw new Error("Choose at most three booking photos.");
  const photos = await Promise.all(
    (input.images ?? []).map((image) =>
      uploadPhoto(image, "booking-attachments"),
    ),
  );
  const result = await gql<{ createBooking: { id: string } | null }>(
    "mutation RequestBooking($input: CreateBookingInput!) { createBooking(input: $input) { id } }",
    {
      input: {
        userId,
        providerUserId: service.provider.userId,
        providerId: service.providerId,
        providerServiceId: service.id,
        agreedPrice: service.price,
        status: "PENDING",
        changeStatus: "NONE",
        location: input.location.trim(),
        description: input.description.trim(),
        scheduledAt: new Date(input.scheduledAt).toISOString(),
        photos,
      },
    },
  );
  if (!result.createBooking) throw new Error("The request was not created.");
  return result.createBooking;
}
