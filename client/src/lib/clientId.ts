/** A random ID for one send. Works without HTTPS too, unlike crypto.randomUUID. */
export const newClientId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
