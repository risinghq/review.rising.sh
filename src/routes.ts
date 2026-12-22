// The paths the Worker answers itself. Everything else is a file of the built
// page, and an unknown path answers with the page, which routes it.
export const WORKER_FIRST = ["/api/*", "/auth/*", "/scan/*"];

export const SIGN_IN_PATH = "/entrar";

export type SignInError = "expired" | "unavailable" | "rejected";

/** Where the Worker sends a person whose sign-in failed; the page explains the reason. */
export const signInErrorPath = (error: SignInError) => `${SIGN_IN_PATH}?error=${error}`;
