import { and, eq } from "drizzle-orm";
import { db } from "../index.js";
import { feedFollows, feeds, users } from "../schema.js";
import { eq, and } from "drizzle-orm";

export async function createFeedFollow(
  userId: string,
  feedId: string
) {
  const [result] = await db
    .insert(feedFollows)
    .values({
      userId,
      feedId,
    })
    .returning();

  const [follow] = await db
    .select({
      id: feedFollows.id,
      createdAt: feedFollows.createdAt,
      updatedAt: feedFollows.updatedAt,
      userId: feedFollows.userId,
      feedId: feedFollows.feedId,
      userName: users.name,
      feedName: feeds.name,
    })
    .from(feedFollows)
    .innerJoin(users, eq(feedFollows.userId, users.id))
    .innerJoin(feeds, eq(feedFollows.feedId, feeds.id))
    .where(
      and(
        eq(feedFollows.userId, result.userId),
        eq(feedFollows.feedId, result.feedId)
      )
    );

  return follow;
}

export async function getFeedFollowsForUser(
  userId: string
) {
  return await db
    .select({
      feedName: feeds.name,
      userName: users.name,
    })
    .from(feedFollows)
    .innerJoin(users, eq(feedFollows.userId, users.id))
    .innerJoin(feeds, eq(feedFollows.feedId, feeds.id))
    .where(eq(feedFollows.userId, userId));
}

export async function deleteFeedFollowByURL(
  userId: string,
  url: string
) {
  const feed = await db
    .select()
    .from(feeds)
    .where(eq(feeds.url, url));

  if (feed.length === 0) {
    throw new Error("feed not found");
  }

  await db
    .delete(feedFollows)
    .where(
      and(
        eq(feedFollows.userId, userId),
        eq(feedFollows.feedId, feed[0].id)
      )
    );
}
