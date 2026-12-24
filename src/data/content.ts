import { gql, listAll } from "@/lib/amplify";
import { assertAccount } from "./accountModules";
import { photoUrl } from "@/lib/uploads";
export type PublishedContent = {
  id: string;
  title: string;
  summary?: string | null;
  bannerImage?: string | null;
  placement: "HOMEPAGE_BANNER" | "HOMEPAGE_CONTENT";
  publishedAt: string;
  imageUrl?: string;
};
export async function listPublishedContent(userId: string) {
  await assertAccount(userId, "CUSTOMER");
  const rows = await listAll<PublishedContent>(
    "query Content($filter:ModelPublishedContentFilterInput,$limit:Int,$nextToken:String){listPublishedContents(filter:$filter,limit:$limit,nextToken:$nextToken){items{id title summary bannerImage placement publishedAt} nextToken}}",
    "listPublishedContents",
  );
  return Promise.all(
    rows
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .map(async (row) => {
        if (!row.bannerImage) return row;
        try {
          return { ...row, imageUrl: await photoUrl(row.bannerImage) };
        } catch {
          return row;
        }
      }),
  );
}
