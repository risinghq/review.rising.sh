export function getCookie(header: string | null, name: string): string | undefined {
  return header
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export const setCookie = (name: string, value: string, path: string, seconds: number) =>
  `${name}=${value}; Max-Age=${seconds}; Path=${path}; HttpOnly; Secure; SameSite=Lax`;

export const clearCookie = (name: string, path: string) => setCookie(name, "", path, 0);
