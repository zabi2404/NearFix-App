import { getCurrentUser } from 'aws-amplify/auth';
import { gql } from '@/lib/amplify';

export type UserProfile = {
  id: string; name: string; email: string; activeRole?: 'CUSTOMER' | 'PROVIDER' | null;
  status: 'ACTIVE' | 'WARNED' | 'SUSPENDED'; profileImage?: string | null;
};
const fields = 'id name email activeRole status profileImage';
async function getProfile(id: string) {
  return (await gql<{ getNearFixUser: UserProfile | null }>(`query GetUser($id: ID!) { getNearFixUser(id: $id) { ${fields} } }`, { id })).getNearFixUser;
}
export async function loadProfile() {
  const { userId } = await getCurrentUser();
  let profile = await getProfile(userId);
  if (!profile) {
    const result = await gql<{ ensureUser: boolean }>('mutation EnsureUser { ensureUser }');
    if (!result.ensureUser) throw new Error('Your account could not be created. Please try again.');
    profile = await getProfile(userId);
  }
  if (!profile || profile.id !== userId) throw new Error('Your NearFix profile is unavailable.');
  return profile;
}
export async function updateName(id: string, name: string) {
  if (!name.trim() || name.trim().length > 100) throw new Error('Enter a name between 1 and 100 characters.');
  const { userId } = await getCurrentUser();
  if (userId !== id) throw new Error('You can only update your own profile.');
  const result = await gql<{ updateNearFixUser: UserProfile | null }>(`mutation UpdateUser($input: UpdateNearFixUserInput!) { updateNearFixUser(input: $input) { ${fields} } }`, { input: { id, name: name.trim() } });
  if (!result.updateNearFixUser) throw new Error('Your profile was not updated.');
  return result.updateNearFixUser;
}
