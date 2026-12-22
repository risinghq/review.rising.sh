const bytesOf = (text: string) => new TextEncoder().encode(text);

const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

export const base64 = (text: string) => encode(bytesOf(text));

export const base64url = (bytes: Uint8Array) =>
  encode(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

export const randomToken = (bytes: number) => base64url(crypto.getRandomValues(new Uint8Array(bytes)));

export const sha256 = async (text: string) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", bytesOf(text)));

export const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
