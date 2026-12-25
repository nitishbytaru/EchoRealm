type Message = { _id: string; createdAt?: string };

const sentAt = (message: Message) => new Date(message.createdAt || 0).getTime();

/**
 * Adds the newest page after a lost connection, keeping older messages already loaded.
 * Returns null if the two don't overlap: the chat was cleared, or more was missed than one page, so start from the page.
 */
export const mergeLatest = <T extends Message>(loaded: T[], latest: T[]): T[] | null => {
  const known = new Set(loaded.map((m) => m._id));
  const missed = latest.filter((m) => !known.has(m._id));
  if (missed.length === latest.length) return null;
  // Something you sent just after reconnecting may already be there, so put everything in order.
  return missed.length ? [...loaded, ...missed].sort((a, b) => sentAt(a) - sentAt(b)) : loaded;
};
