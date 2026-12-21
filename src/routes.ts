// The paths the Worker answers itself. Everything else is a file of the built
// page, and an unknown path answers with the page, which routes it.
export const WORKER_FIRST = ["/api/*", "/auth/*", "/scan/*"];
