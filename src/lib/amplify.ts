import { Amplify } from "aws-amplify";
import Constants from "expo-constants";
import { generateClient } from "aws-amplify/api";

const outputs = Constants.expoConfig?.extra?.amplifyOutputs;
export const backendConfigured = Boolean(outputs?.auth && outputs?.data);
if (backendConfigured) Amplify.configure(outputs);

// Keep the mobile client independent of the web's server/CDK dependencies.
// GraphQL selections deliberately exclude private verification documents.
type GraphqlClient = {
  graphql(input: {
    query: string;
    variables: Record<string, unknown>;
    authMode: "userPool";
  }): Promise<{ data?: unknown; errors?: readonly { message: string }[] }>;
};
let client: GraphqlClient | undefined;
export async function gql<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  if (!backendConfigured)
    throw new Error("The shared NearFix backend is not configured.");
  client ??= generateClient() as unknown as GraphqlClient;
  const result = await client.graphql({
    query,
    variables,
    authMode: "userPool",
  });
  if (!("data" in result)) throw new Error("Unexpected API response.");
  if (result.errors?.length)
    throw new Error(result.errors.map((error) => error.message).join("; "));
  return result.data as T;
}

export async function listAll<T>(
  query: string,
  key: string,
  filter?: object,
): Promise<T[]> {
  let nextToken: string | null | undefined;
  const items: T[] = [];
  do {
    const result: Record<
      string,
      { items: (T | null)[]; nextToken?: string | null }
    > = await gql(query, { filter, limit: 100, nextToken });
    const page = result[key];
    if (!page) throw new Error("The backend did not return a list.");
    items.push(...page.items.filter((row): row is T => row != null));
    nextToken = page.nextToken;
  } while (nextToken);
  return items;
}
