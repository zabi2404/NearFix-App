import { gql, listAll } from "@/lib/amplify";
import { assertRole } from "./bookingActions";
import {
  listProviderProfile,
  providerFields,
  serviceFields,
  type Provider,
  type Service,
} from "./marketplace";

export const pricingTypes = [
  "PER_TASK",
  "PER_HOUR",
  "PER_DAY",
  "PER_PRODUCT",
] as const;
export type PricingType = (typeof pricingTypes)[number];
export type ListingInput = {
  category: string;
  price: number;
  pricingType: PricingType;
  description: string;
  images?: PickedImage[];
};
export type Category = { id: string; name: string; isActive?: boolean | null };
export async function listCategories() {
  const items = await listAll<Category>(
    "query Categories($filter: ModelCategoryFilterInput,$limit:Int,$nextToken:String){listCategories(filter:$filter,limit:$limit,nextToken:$nextToken){items{id name isActive} nextToken}}",
    "listCategories",
    { isActive: { eq: true } },
  );
  return items
    .filter((x) => x.isActive)
    .sort((a, b) => a.name.localeCompare(b.name));
}
async function currentProvider(userId: string) {
  await assertRole(userId, "PROVIDER");
  const provider = await listProviderProfile(userId);
  if (!provider || provider.verificationStatus !== "APPROVED")
    throw new Error("An approved provider account is required.");
  return provider;
}
export async function listOwnServices(userId: string, providerId: string) {
  const provider = await currentProvider(userId);
  if (provider.id !== providerId)
    throw new Error("Your provider workspace changed.");
  const results = await listAll<Service>(
    `query OwnServices($filter:ModelProviderServiceFilterInput,$limit:Int,$nextToken:String){listProviderServices(filter:$filter,limit:$limit,nextToken:$nextToken){items{${serviceFields}} nextToken}}`,
    "listProviderServices",
    { providerId: { eq: provider.id } },
  );
  return results.filter((x) => x.providerId === provider.id);
}
export async function saveListing(
  userId: string,
  input: ListingInput,
  existing?: Service,
) {
  const provider = await currentProvider(userId);
  const category = input.category.trim(),
    description = input.description.trim();
  if (
    !category ||
    category.length > 80 ||
    !Number.isInteger(input.price) ||
    input.price < 0 ||
    input.price > 2147483647 ||
    !pricingTypes.includes(input.pricingType) ||
    description.length > 2000
  )
    throw new Error(
      "Enter a valid category, price, pricing unit and description.",
    );
  const retainedImages = (existing?.ProductImages ?? []).filter(
    (value): value is string => !!value,
  );
  if ((input.images?.length ?? 0) + retainedImages.length > 8)
    throw new Error("A listing can have at most eight photos.");
  const uploaded = await Promise.all(
    (input.images ?? []).map((image) =>
      uploadPhoto(image, "provider-services"),
    ),
  );
  const fields = {
    ProductImages: [...retainedImages, ...uploaded],
    category,
    description,
    price: input.price,
    pricingType: input.pricingType,
  };
  if (existing) {
    if (existing.providerId !== provider.id || !existing.updatedAt)
      throw new Error("This listing is unavailable. Refresh and try again.");
    const { updateProviderService } = await gql<{
      updateProviderService: Service | null;
    }>(
      `mutation EditListing($input:UpdateProviderServiceInput!,$condition:ModelProviderServiceConditionInput){updateProviderService(input:$input,condition:$condition){${serviceFields}}}`,
      {
        input: { id: existing.id, ...fields },
        condition: {
          providerId: { eq: provider.id },
          updatedAt: { eq: existing.updatedAt },
        },
      },
    );
    if (!updateProviderService) throw new Error("Listing was not updated.");
    return updateProviderService;
  }
  const { createProviderService } = await gql<{
    createProviderService: Service | null;
  }>(
    `mutation CreateListing($input:CreateProviderServiceInput!){createProviderService(input:$input){${serviceFields}}}`,
    {
      input: {
        ...fields,
        providerId: provider.id,
        isActive: true,
      },
    },
  );
  if (!createProviderService) throw new Error("Listing was not created.");
  return createProviderService;
}
export async function changeListingVisibility(
  userId: string,
  listing: Service,
) {
  const provider = await currentProvider(userId);
  if (listing.providerId !== provider.id || !listing.updatedAt)
    throw new Error("Listing is unavailable. Refresh and try again.");
  const { updateProviderService } = await gql<{
    updateProviderService: Service | null;
  }>(
    `mutation ListingVisibility($input:UpdateProviderServiceInput!,$condition:ModelProviderServiceConditionInput){updateProviderService(input:$input,condition:$condition){${serviceFields}}}`,
    {
      input: { id: listing.id, isActive: !listing.isActive },
      condition: {
        providerId: { eq: provider.id },
        updatedAt: { eq: listing.updatedAt },
      },
    },
  );
  if (!updateProviderService) throw new Error("Visibility was not changed.");
  return updateProviderService;
}
export async function saveProviderProfile(
  userId: string,
  input: {
    businessName: string;
    serviceArea: string;
    bio: string;
    experience: string;
  },
) {
  await currentProvider(userId);
  const businessName = input.businessName.trim(),
    serviceArea = input.serviceArea.trim();
  if (
    !businessName ||
    !serviceArea ||
    businessName.length > 100 ||
    serviceArea.length > 200 ||
    input.bio.length > 2000 ||
    input.experience.length > 100
  )
    throw new Error(
      "Check the business name, service area, biography and experience.",
    );
  const { updateMyProviderProfile } = await gql<{
    updateMyProviderProfile: Provider | null;
  }>(
    `mutation SaveProvider($businessName:String!,$serviceArea:String!,$bio:String,$experience:String){updateMyProviderProfile(businessName:$businessName,serviceArea:$serviceArea,bio:$bio,experience:$experience){${providerFields}}}`,
    {
      businessName,
      serviceArea,
      bio: input.bio.trim(),
      experience: input.experience.trim(),
    },
  );
  if (!updateMyProviderProfile)
    throw new Error("Provider profile was not saved.");
  return updateMyProviderProfile;
}

export type ProviderApplicationStatus = {
  id: string;
  userId: string;
  applicationStatus: "PENDING" | "APPROVED" | "REJECTED";
  businessName: string;
  serviceArea: string;
  updatedAt: string;
};
export async function listMyApplications(userId: string) {
  await assertRole(userId, "CUSTOMER");
  const applications = await listAll<ProviderApplicationStatus>(
    "query MyApplications($filter:ModelProviderApplicationFilterInput,$limit:Int,$nextToken:String){listProviderApplications(filter:$filter,limit:$limit,nextToken:$nextToken){items{id userId applicationStatus businessName serviceArea updatedAt} nextToken}}",
    "listProviderApplications",
    { userId: { eq: userId } },
  );
  return applications
    .filter((x) => x.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

import {
  uploadPhoto,
  testUploadsEnabled,
  type PickedImage,
} from "@/lib/uploads";
import { normalizeTestApplication } from "@/lib/moduleGuards";
export async function submitProviderApplication(
  userId: string,
  input: {
    businessName: string;
    serviceArea: string;
    legalName: string;
    cnic: string;
    selfie: PickedImage;
    front: PickedImage;
    back: PickedImage;
  },
) {
  await assertRole(userId, "CUSTOMER");
  if (!testUploadsEnabled)
    throw new Error(
      "Identity submission is available only in the explicitly configured synthetic test environment.",
    );
  const { businessName, serviceArea, CNICNAME, CNICNumber } =
    normalizeTestApplication(input);
  const existing = await listMyApplications(userId);
  if (
    existing.some(
      (a) =>
        a.applicationStatus === "PENDING" || a.applicationStatus === "APPROVED",
    )
  )
    throw new Error("You already have a pending or approved application.");
  const [selfie, CNICFrontSide, CNICBackSide] = await Promise.all([
    uploadPhoto(input.selfie, "provider-applications"),
    uploadPhoto(input.front, "provider-applications"),
    uploadPhoto(input.back, "provider-applications"),
  ]);
  const { createMyProviderApplication } = await gql<{
    createMyProviderApplication: ProviderApplicationStatus | null;
  }>(
    "mutation ApplyProvider($businessName:String!,$serviceArea:String!,$CNICNAME:String,$CNICNumber:String,$selfie:String,$CNICFrontSide:String,$CNICBackSide:String){createMyProviderApplication(businessName:$businessName,serviceArea:$serviceArea,CNICNAME:$CNICNAME,CNICNumber:$CNICNumber,selfie:$selfie,CNICFrontSide:$CNICFrontSide,CNICBackSide:$CNICBackSide){id userId businessName serviceArea applicationStatus updatedAt}}",
    {
      businessName,
      serviceArea,
      CNICNAME,
      CNICNumber,
      selfie,
      CNICFrontSide,
      CNICBackSide,
    },
  );
  if (!createMyProviderApplication)
    throw new Error("Provider application was not created.");
  return createMyProviderApplication;
}
