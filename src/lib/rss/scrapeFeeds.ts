import {
  getNextFeedToFetch,
  markFeedFetched,
} from "../db/queries/feeds.js";
import { createPost } from "../db/queries/posts.js";
import { fetchFeed } from "./fetchFeed.js";


export async function scrapeFeeds() {
  const feed = await getNextFeedToFetch();

  if (!feed) {
    throw new Error("no feeds found");
  }

  console.log(`Fetching feed: ${feed.name}`);

  const rssFeed = await fetchFeed(feed.url);

  await markFeedFetched(feed.id);

  for (const item of rssFeed.channel.item) {
    for (const item of rssFeed.channel.item) {
  const publishedAt = item.pubDate
    ? new Date(item.pubDate)
    : null;

  await createPost(
    item.title,
    item.link,
    item.description ?? null,
    publishedAt,
    feed.id
  );
}
  }
}
