import { fetchFeed } from "./lib/rss/fetchFeed.js";
import { readConfig, setUser } from "./config.js";
import { createUser, deleteUsers, getUserByName, getUsers } from "./lib/db/queries/users.js";
import { createFeed, getFeeds} from "./lib/db/queries/feeds.js";
import type { Feed, User } from "./lib/db/schema.js";
import {
 deleteFeedFollowByURL, createFeedFollow, getFeedFollowsForUser
} from "./lib/db/queries/feedFollows.js";

import {
  getFeedByURL, markFeedFetched, getNextFeedToFetch
} from "./lib/db/queries/feeds.js";
import { parseDuration } from "./utils.js";
import { scrapeFeeds } from "./lib/rss/scrapeFeeds.js";
import { createPost, getPostsForUser } from "./lib/db/queries/posts.js";

export function middlewareLoggedIn(
  handler: UserCommandHandler
): CommandHandler {
  return async function (
    cmdName: string,
    ...args: string[]
  ): Promise<void> {

    const config = readConfig();

    if (!config.currentUserName) {
      throw new Error("no current user");
    }

    const user = await getUserByName(config.currentUserName);

    if (!user) {
      throw new Error(
        `User ${config.currentUserName} not found`
      );
    }

    await handler(cmdName, user, ...args);
  };
}

export type CommandHandler = (
  cmdName: string,
  ...args: string[]
) => Promise<void>;

export type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

export type CommandsRegistry = {
  [key: string]: CommandHandler;
};

export type UserCommandHandler = (
  cmdName: string,
  user: User,
  ...args: string[]
) => Promise<void>;

function printFeed(feed: Feed, user: User) {
  console.log("Feed:");
  console.log(`ID: ${feed.id}`);
  console.log(`Name: ${feed.name}`);
  console.log(`URL: ${feed.url}`);
  console.log(`User: ${user.name}`);
}

export async function handlerLogin(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("username is required");
  }

  const username = args[0];

  const user = await getUserByName(username);

  if (!user) {
    throw new Error("user does not exist");
  }

  setUser(username);

  console.log(`User has been set to ${username}`);
}

export async function handlerReset(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  await deleteUsers();
  console.log("Users table reset.");
}

export async function handlerUsers(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const users = await getUsers();

 
  const config = readConfig();

  for (const user of users) {
    if (user.name === config.currentUserName) {
      console.log(`* ${user.name} (current)`);
    } else {
      console.log(`* ${user.name}`);
    }
  }
}

export async function handlerBrowse(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {

  let limit = 2;

  if (args.length > 0) {
    limit = Number(args[0]);
  }

  const posts = await getPostsForUser(
    user.id,
    limit
  );

  for (const post of posts) {
    console.log(`* ${post.title}`);
    console.log(post.url);
    console.log();
  }
}

export async function handlerAgg(
  cmdName: string,
  ...args: string[]
): Promise<void> {

  if (args.length === 0) {
    throw new Error("duration is required");
  }

  const timeBetweenRequests = parseDuration(args[0]);

  console.log(
    `Collecting feeds every ${args[0]}`
  );


  async function handleError(err: unknown) {
    console.error(err);
  }


  await scrapeFeeds().catch(handleError);


  const interval = setInterval(() => {
    scrapeFeeds().catch(handleError);
  }, timeBetweenRequests);


  await new Promise<void>((resolve) => {
    process.on("SIGINT", () => {
      console.log(
        "Shutting down feed aggregator..."
      );

      clearInterval(interval);

      resolve();
    });
  });
}

export async function handlerUnfollow(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {

  if (args.length === 0) {
    throw new Error("feed URL is required");
  }

  const url = args[0];

  await deleteFeedFollowByURL(
    user.id,
    url
  );

  console.log("Unfollowed successfully");
}

export async function handlerAddFeed(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length < 2) {
    throw new Error("name and url are required");
  }

  const [name, url] = args;

  const feed = await createFeed(name, url, user.id);

const follow = await createFeedFollow(user.id, feed.id);

console.log(`Feed: ${follow.feedName}`);
console.log(`User: ${follow.userName}`);
}

export async function handlerFeeds(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const feeds = await getFeeds();

  for (const feed of feeds) {
    console.log(`Name: ${feed.feedName}`);
    console.log(`URL: ${feed.feedURL}`);
    console.log(`User: ${feed.userName}`);
    console.log();
  }
}

export async function handlerRegister(
  cmdName: string,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("username is required");
  }

  const username = args[0];

  const existingUser = await getUserByName(username);

  if (existingUser) {
    throw new Error("user already exists");
  }

  const user = await createUser(username);

  setUser(username);

  console.log("User created successfully!");
  console.log(user);
}

export async function handlerFollow(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  if (args.length === 0) {
    throw new Error("feed URL is required");
  }

  const url = args[0];
 
  const feed = await getFeedByURL(url);

  if (!feed) {
    throw new Error("feed not found");
  }

  const follow = await createFeedFollow(user.id, feed.id);

  console.log(`Feed: ${follow.feedName}`);
  console.log(`User: ${follow.userName}`);
}

export async function handlerFollowing(
  cmdName: string,
  user: User,
  ...args: string[]
): Promise<void> {
  
  const follows = await getFeedFollowsForUser(user.id);

  for (const follow of follows) {
    console.log(`* ${follow.feedName}`);
  }
}

export function registerCommand(
  registry: CommandsRegistry,
  cmdName: string,
  handler: CommandHandler
): void {
  registry[cmdName] = handler;
}

export async function runCommand(
  registry: CommandsRegistry,
  cmdName: string,
  ...args: string[]
): Promise<void> {
  const handler = registry[cmdName];

  if (!handler) {
    throw new Error(`unknown command: ${cmdName}`);
  }

  await handler(cmdName, ...args);
}
