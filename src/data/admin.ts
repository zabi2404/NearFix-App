import { gql, listAll } from "@/lib/amplify";
import { assertAccount, ticketFields, type Ticket } from "./accountModules";
import {
  listBookings,
  providerFields,
  serviceFields,
  type Provider,
  type Service,
} from "./marketplace";
import type { ProviderApplicationStatus, Category } from "./provider";
import { testUploadsEnabled, photoUrl } from "@/lib/uploads";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  status: "ACTIVE" | "WARNED" | "SUSPENDED";
  activeRole?: string | null;
  updatedAt: string;
};
export type AdminCategory = Category & { updatedAt: string };
export type AuditEvent = {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityName: string;
  createdAt: string;
};
const applicationFields =
  "id userId businessName serviceArea applicationStatus updatedAt";
const userFields = "id name email status activeRole updatedAt";
const categoryFields = "id name isActive updatedAt";
export async function adminSnapshot(userId: string) {
  await assertAccount(userId, "ADMIN");
  const [
    users,
    providers,
    services,
    applications,
    categories,
    tickets,
    bookings,
    audit,
  ] = await Promise.all([
    listAll<AdminUser>(
      `query AdminUsers($filter:ModelNearFixUserFilterInput,$limit:Int,$nextToken:String){listNearFixUsers(filter:$filter,limit:$limit,nextToken:$nextToken){items{${userFields}} nextToken}}`,
      "listNearFixUsers",
    ),
    listAll<Provider>(
      `query AdminProviders($filter:ModelNearFixProviderFilterInput,$limit:Int,$nextToken:String){listNearFixProviders(filter:$filter,limit:$limit,nextToken:$nextToken){items{${providerFields}} nextToken}}`,
      "listNearFixProviders",
    ),
    listAll<Service>(
      `query AdminServices($filter:ModelProviderServiceFilterInput,$limit:Int,$nextToken:String){listProviderServices(filter:$filter,limit:$limit,nextToken:$nextToken){items{${serviceFields}} nextToken}}`,
      "listProviderServices",
    ),
    listAll<ProviderApplicationStatus>(
      `query AdminApplications($filter:ModelProviderApplicationFilterInput,$limit:Int,$nextToken:String){listProviderApplications(filter:$filter,limit:$limit,nextToken:$nextToken){items{${applicationFields}} nextToken}}`,
      "listProviderApplications",
    ),
    listAll<AdminCategory>(
      `query AdminCategories($filter:ModelCategoryFilterInput,$limit:Int,$nextToken:String){listCategories(filter:$filter,limit:$limit,nextToken:$nextToken){items{${categoryFields}} nextToken}}`,
      "listCategories",
    ),
    listAll<Ticket>(
      `query AdminTickets($filter:ModelSupportFilterInput,$limit:Int,$nextToken:String){listSupports(filter:$filter,limit:$limit,nextToken:$nextToken){items{${ticketFields}} nextToken}}`,
      "listSupports",
    ),
    listBookings("ADMIN", userId),
    listAll<AuditEvent>(
      "query AdminAudit($filter:ModelAdminAuditLogFilterInput,$limit:Int,$nextToken:String){listAdminAuditLogs(filter:$filter,limit:$limit,nextToken:$nextToken){items{id actorName action entityType entityName createdAt} nextToken}}",
      "listAdminAuditLogs",
    ),
  ]);
  return {
    users,
    providers,
    services,
    applications,
    categories,
    tickets,
    bookings,
    audit: audit.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}
async function recordAudit(
  userId: string,
  action: string,
  entityType: string,
  entityId: string,
  entityName: string,
  oldValues: unknown,
  newValues: unknown,
) {
  await assertAccount(userId, "ADMIN");
  const { recordAdminAuditLog } = await gql<{
    recordAdminAuditLog: { id: string } | null;
  }>(
    "mutation Audit($action:String!,$entityType:String!,$entityId:String!,$entityName:String!,$oldValues:String,$newValues:String){recordAdminAuditLog(action:$action,entityType:$entityType,entityId:$entityId,entityName:$entityName,oldValues:$oldValues,newValues:$newValues){id}}",
    {
      action,
      entityType,
      entityId,
      entityName,
      oldValues: JSON.stringify(oldValues),
      newValues: JSON.stringify(newValues),
    },
  );
  if (!recordAdminAuditLog)
    throw new Error(
      "Change saved but audit record was not confirmed. Refresh before retrying.",
    );
}
export async function reviewApplication(
  userId: string,
  app: ProviderApplicationStatus,
  decision: "APPROVED" | "REJECTED",
) {
  await assertAccount(userId, "ADMIN");
  if (!testUploadsEnabled)
    throw new Error(
      "Provider verification is restricted to the designated synthetic test environment until privacy authorization is hardened.",
    );
  const { getProviderApplication } = await gql<{
    getProviderApplication: ProviderApplicationStatus | null;
  }>(
    `query CurrentApp($id:ID!){getProviderApplication(id:$id){${applicationFields}}}`,
    { id: app.id },
  );
  if (
    !getProviderApplication ||
    getProviderApplication.updatedAt !== app.updatedAt ||
    getProviderApplication.applicationStatus !== "PENDING"
  )
    throw new Error("Application changed. Refresh to review the latest state.");
  const { reviewProviderApplication } = await gql<{
    reviewProviderApplication: ProviderApplicationStatus | null;
  }>(
    `mutation ReviewApplication($applicationId:ID!,$applicationStatus:ApplicationStatus!){reviewProviderApplication(applicationId:$applicationId,applicationStatus:$applicationStatus){${applicationFields}}}`,
    { applicationId: app.id, applicationStatus: decision },
  );
  if (!reviewProviderApplication) throw new Error("Review was not saved.");
  return reviewProviderApplication;
}
export async function getApplicationImages(
  userId: string,
  applicationId: string,
) {
  await assertAccount(userId, "ADMIN");
  if (!testUploadsEnabled)
    throw new Error(
      "Verification photos can be viewed only in the synthetic test environment.",
    );
  const { getProviderApplication } = await gql<{
    getProviderApplication: {
      selfie?: string;
      CNICFrontSide?: string;
      CNICBackSide?: string;
    } | null;
  }>(
    "query VerificationImages($id:ID!){getProviderApplication(id:$id){selfie CNICFrontSide CNICBackSide}}",
    { id: applicationId },
  );
  if (!getProviderApplication) throw new Error("Application not found.");
  const paths = [
    getProviderApplication.selfie,
    getProviderApplication.CNICFrontSide,
    getProviderApplication.CNICBackSide,
  ];
  return Promise.all(
    paths
      .filter((p): p is string => !!p && p.startsWith("provider-applications/"))
      .map(photoUrl),
  );
}
export async function setUserStatus(
  userId: string,
  user: AdminUser,
  status: AdminUser["status"],
) {
  await assertAccount(userId, "ADMIN");
  if (user.id === userId)
    throw new Error("You cannot change your own access status.");
  const { updateNearFixUser } = await gql<{
    updateNearFixUser: AdminUser | null;
  }>(
    `mutation UserStatus($input:UpdateNearFixUserInput!,$condition:ModelNearFixUserConditionInput){updateNearFixUser(input:$input,condition:$condition){${userFields}}}`,
    {
      input: { id: user.id, status },
      condition: { updatedAt: { eq: user.updatedAt } },
    },
  );
  if (!updateNearFixUser) throw new Error("Account status was not changed.");
  await recordAudit(
    userId,
    "USER_STATUS_UPDATED",
    "USER",
    user.id,
    user.name,
    { status: user.status },
    { status },
  );
  return updateNearFixUser;
}
export async function adminCategory(
  userId: string,
  name: string,
  existing?: AdminCategory,
) {
  await assertAccount(userId, "ADMIN");
  if (existing) {
    const { updateCategory } = await gql<{
      updateCategory: AdminCategory | null;
    }>(
      `mutation ToggleCategory($input:UpdateCategoryInput!,$condition:ModelCategoryConditionInput){updateCategory(input:$input,condition:$condition){${categoryFields}}}`,
      {
        input: { id: existing.id, isActive: !existing.isActive },
        condition: { updatedAt: { eq: existing.updatedAt } },
      },
    );
    if (!updateCategory) throw new Error("Category was not updated.");
    await recordAudit(
      userId,
      "CATEGORY_UPDATED",
      "CATEGORY",
      existing.id,
      existing.name,
      { isActive: existing.isActive },
      { isActive: updateCategory.isActive },
    );
    return updateCategory;
  }
  name = name.trim();
  if (!name || name.length > 80)
    throw new Error("Enter a category name up to 80 characters.");
  const { createCategory } = await gql<{
    createCategory: AdminCategory | null;
  }>(
    `mutation AddCategory($input:CreateCategoryInput!){createCategory(input:$input){${categoryFields}}}`,
    { input: { name, isActive: true } },
  );
  if (!createCategory) throw new Error("Category was not created.");
  await recordAudit(
    userId,
    "CATEGORY_CREATED",
    "CATEGORY",
    createCategory.id,
    name,
    null,
    { isActive: true },
  );
  return createCategory;
}
export async function adminListingVisibility(userId: string, item: Service) {
  await assertAccount(userId, "ADMIN");
  if (!item.updatedAt) throw new Error("Refresh the listing first.");
  const { updateProviderService } = await gql<{
    updateProviderService: Service | null;
  }>(
    `mutation ListingAdmin($input:UpdateProviderServiceInput!,$condition:ModelProviderServiceConditionInput){updateProviderService(input:$input,condition:$condition){${serviceFields}}}`,
    {
      input: { id: item.id, isActive: !item.isActive },
      condition: { updatedAt: { eq: item.updatedAt } },
    },
  );
  if (!updateProviderService) throw new Error("Listing was not changed.");
  await recordAudit(
    userId,
    "LISTING_VISIBILITY_UPDATED",
    "SERVICE",
    item.id,
    item.category,
    { isActive: item.isActive },
    { isActive: updateProviderService.isActive },
  );
  return updateProviderService;
}
export async function respondTicket(
  userId: string,
  ticket: Ticket,
  status: "OPEN" | "IN_REVIEW" | "RESOLVED",
  response: string,
) {
  await assertAccount(userId, "ADMIN");
  if (response.trim().length > 5000)
    throw new Error("Response must be under 5,000 characters.");
  const { updateSupport } = await gql<{ updateSupport: Ticket | null }>(
    `mutation AdminSupport($input:UpdateSupportInput!,$condition:ModelSupportConditionInput){updateSupport(input:$input,condition:$condition){${ticketFields}}}`,
    {
      input: {
        id: ticket.id,
        status,
        adminResponse: response.trim() || null,
        resolvedBy: status === "RESOLVED" ? userId : null,
        resolvedAt: status === "RESOLVED" ? new Date().toISOString() : null,
      },
      condition: { updatedAt: { eq: ticket.updatedAt } },
    },
  );
  if (!updateSupport) throw new Error("Support ticket was not updated.");
  await recordAudit(
    userId,
    "SUPPORT_TICKET_UPDATED",
    "SUPPORT",
    ticket.id,
    `Ticket ${ticket.id}`,
    { status: ticket.status },
    { status },
  );
  return updateSupport;
}
export async function requestProviderCorrection(
  userId: string,
  provider: Provider,
) {
  await assertAccount(userId, "ADMIN");
  if (!provider.updatedAt) throw new Error("Refresh the provider record.");
  const { updateNearFixProvider } = await gql<{
    updateNearFixProvider: Provider | null;
  }>(
    `mutation ProviderCorrection($input:UpdateNearFixProviderInput!,$condition:ModelNearFixProviderConditionInput){updateNearFixProvider(input:$input,condition:$condition){${providerFields}}}`,
    {
      input: {
        id: provider.id,
        verificationStatus: "CHANGE_REQUESTED",
        availabilityStatus: "OFFLINE",
      },
      condition: { updatedAt: { eq: provider.updatedAt } },
    },
  );
  if (!updateNearFixProvider)
    throw new Error("Provider status did not change.");
  await recordAudit(
    userId,
    "PROVIDER_CHANGE_REQUESTED",
    "PROVIDER",
    provider.id,
    provider.businessName || provider.id,
    { verificationStatus: provider.verificationStatus },
    { verificationStatus: "CHANGE_REQUESTED" },
  );
  return updateNearFixProvider;
}
export async function adminSendNotification(
  userId: string,
  recipient: AdminUser,
  title: string,
  description: string,
) {
  await assertAccount(userId, "ADMIN");
  title = title.trim();
  description = description.trim();
  if (!title || title.length > 100 || !description || description.length > 1000)
    throw new Error(
      "Enter a title up to 100 characters and a message up to 1,000 characters.",
    );
  const { createNotification } = await gql<{
    createNotification: { id: string } | null;
  }>(
    "mutation AdminNotice($input:CreateNotificationInput!){createNotification(input:$input){id}}",
    { input: { userId: recipient.id, title, description, isRead: false } },
  );
  if (!createNotification) throw new Error("Notification was not created.");
  await recordAudit(
    userId,
    "NOTIFICATION_CREATED",
    "NOTIFICATION",
    createNotification.id,
    title,
    null,
    { recipientId: recipient.id },
  );
  return createNotification;
}
