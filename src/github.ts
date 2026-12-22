import { base64 } from "./crypto.ts";

const API = "https://api.github.com";

export type Call = (path: string, init?: RequestInit) => Promise<any>;

export interface PullRequest {
  title: string;
  body: string;
  base: string;
  branch: string;
  files: { path: string; content: string }[];
}

// Paths are relative to the repository, except /graphql.
export function github(token: string, repo: string): Call {
  return async (path, init = {}) => {
    const url = path === "/graphql" ? `${API}/graphql` : `${API}/repos/${repo}${path}`;
    const response = await fetch(url, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "User-Agent": "review.rising.sh",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body && { "Content-Type": "application/json" }),
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`GitHub ${init.method ?? "GET"} ${path}: ${response.status}`);
    if (response.status === 204) return null;
    const body = (await response.json()) as any;
    if (body.errors) throw new Error(`GitHub ${path}: ${body.errors[0]?.message}`);
    return body;
  };
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

const COMMIT = `mutation($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid } }
}`;

// Commits the files to a new branch and opens a pull request. Returns its number.
// The commit goes through GraphQL because GitHub signs those commits and the
// target branch requires verified signatures; the git-data API leaves them unsigned.
export async function openPullRequest(call: Call, repo: string, pull: PullRequest): Promise<number> {
  const { title, body, base, branch, files } = pull;
  const head = (await call(`/git/ref/heads/${base}`)).object.sha as string;
  await call("/git/refs", post({ ref: `refs/heads/${branch}`, sha: head }));
  try {
    await call(
      "/graphql",
      post({
        query: COMMIT,
        variables: {
          input: {
            branch: { repositoryNameWithOwner: repo, branchName: branch },
            message: { headline: title },
            expectedHeadOid: head,
            fileChanges: { additions: files.map((f) => ({ path: f.path, contents: base64(f.content) })) },
          },
        },
      }),
    );
    const opened = await call("/pulls", post({ title, head: branch, base, body }));
    return opened.number;
  } catch (error) {
    // The next run opens a new branch, so this one would stay behind.
    await call(`/git/refs/heads/${branch}`, { method: "DELETE" }).catch((failure) => console.error(failure));
    throw error;
  }
}
