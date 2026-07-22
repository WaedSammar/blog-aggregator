import {
  createFeedFollow,
  getFeedFollowsForUser,
} from "./lib/db/queries/feedFollows.js";

import {
  createFeed,
  getFeedByURL,
  getFeeds,
} from "./lib/db/queries/feeds.js";

export async function handlerFollow(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("feed URL is required");
  }

  const url = args[0];

  const config = readConfig();

  if (!config.currentUserName) {
    throw new Error("no current user");
  }

  const user = await getUserByName(config.currentUserName);

  if (!user) {
    throw new Error("current user not found");
  }

  const feed = await getFeedByURL(url);

  if (!feed) {
    throw new Error("feed not found");
  }

  const follow = await createFeedFollow(user.id, feed.id);

  console.log(`Feed: ${follow.feedName}`);
  console.log(`User: ${follow.userName}`);
}
