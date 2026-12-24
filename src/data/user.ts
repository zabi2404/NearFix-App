import { getCurrentUser, fetchAuthSession } from "aws-amplify/auth";
import { verifiedRoles } from "@/lib/roles";
import { uploadPhoto, type PickedImage } from "@/lib/uploads";
import { gql } from "@/lib/amplify";

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  activeRole?: "CUSTOMER" | "PROVIDER" | null;
  status: "ACTIVE" | "WARNED" | "SUSPENDED";
  profileImage?: string | null;
};
const fields = "id name email activeRole status profileImage";
async function getProfile(id: string) {
  return (
    await gql<{ getNearFixUser: UserProfile | null }>(
      `query GetUser($id: ID!) { getNearFixUser(id: $id) { ${fields} } }`,
      { id },
    )
  ).getNearFixUser;
}
export async function loadProfile() {
  const { userId } = await getCurrentUser();
  let profile = await getProfile(userId);
  if (!profile) {
    const result = await gql<{ ensureUser: boolean }>(
      "mutation EnsureUser { ensureUser }",
    );
    if (!result.ensureUser)
      throw new Error("Your account could not be created. Please try again.");
    profile = await getProfile(userId);
  }
  if (!profile || profile.id !== userId)
    throw new Error("Your NearFix profile is unavailable.");
  return profile;
}
export async function updateName(id: string, name: string) {
  if (!name.trim() || name.trim().length > 100)
    throw new Error("Enter a name between 1 and 100 characters.");
  const { userId } = await getCurrentUser();
  if (userId !== id) throw new Error("You can only update your own profile.");
  const result = await gql<{ updateNearFixUser: UserProfile | null }>(
    `mutation UpdateUser($input: UpdateNearFixUserInput!) { updateNearFixUser(input: $input) { ${fields} } }`,
    { input: { id, name: name.trim() } },
  );
  if (!result.updateNearFixUser)
    throw new Error("Your profile was not updated.");
  return result.updateNearFixUser;
}

export async function updateAvatar(id: string, image: PickedImage) {
  const { userId } = await getCurrentUser();
  if (userId !== id) throw new Error("You can only update your own profile.");
  const profileImage = await uploadPhoto(image, "profile-images");
  const { updateNearFixUser } = await gql<{
    updateNearFixUser: UserProfile | null;
  }>(
    `mutation Avatar($input:UpdateNearFixUserInput!){updateNearFixUser(input:$input){${fields}}}`,
    { input: { id, profileImage } },
  );
  if (!updateNearFixUser) throw new Error("Profile photo was not saved.");
  return updateNearFixUser;
}
export async function changeWorkspace(
  id: string,
  role: "CUSTOMER" | "PROVIDER",
) {
  const [user, session] = await Promise.all([
    getCurrentUser(),
    fetchAuthSession({ forceRefresh: true }),
  ]);
  if (
    user.userId !== id ||
    !verifiedRoles(session.tokens?.idToken?.payload["cognito:groups"]).includes(
      role,
    )
  )
    throw new Error("You do not have access to that workspace.");
  const { updateNearFixUser } = await gql<{
    updateNearFixUser: UserProfile | null;
  }>(
    `mutation Workspace($input:UpdateNearFixUserInput!){updateNearFixUser(input:$input){${fields}}}`,
    { input: { id, activeRole: role } },
  );
  if (!updateNearFixUser) throw new Error("Workspace was not updated.");
  return updateNearFixUser;
}
