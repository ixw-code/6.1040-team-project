import { ref } from "vue";
import { api } from "../api/client.ts";

interface Me {
  user: string;
  username: string;
}

const me = ref<Me | null>(null);
const checked = ref(false);
const error = ref<string | null>(null);
const household = ref("");

async function load() {
  const result = await api.user.me();
  me.value = "error" in result ? null : result;
  checked.value = true;
}

/**
 * Awaits a sign-in request. On success, loads the signed-in person and returns null. On a refusal, sets
 * `error` to the sentence `messages` gives for the HTTP category, and returns the category.
 */
async function enter(answer: Promise<object>, messages: Record<string, string>): Promise<string | null> {
  const result = await answer;
  if ("error" in result && typeof result.error === "string") {
    error.value = messages[result.error] ?? "Something went wrong. Try again.";
    return result.error;
  }
  error.value = null;
  await load();
  return null;
}

/** Signs out, then reloads the page so that the tab's uploads, polling, and requests stop. */
async function signOut() {
  await api.user.logout();
  window.location.assign("/sign-in");
}

async function deleteAccount(password: string): Promise<string | undefined> {
  const result = await api.user.delete({ password });
  if (!("error" in result)) {
    window.location.replace("/sign-in");
    return;
  }
  if (result.error === "CONFLICT") {
    return "Transfer oversight or delete each household you oversee before deleting your account.";
  }
  if (result.error === "UNAUTHORIZED") {
    // The HTTP API returns 401 for both an expired session and an incorrect password.
    const current = await api.user.me();
    if (!("error" in current)) return "Your password is incorrect.";
    if (current.error === "UNAUTHORIZED") {
      sessionEnded();
      return;
    }
  }
  return "Couldn't delete your account. Try again.";
}

/** Shows the sign-in screen when an endpoint call is refused because the session ended. */
function sessionEnded() {
  error.value = "Your session has ended. Sign in again.";
  me.value = null;
}


/** The signed-in person, and the functions that call `/auth/me` and `/auth/logout`, shared by every component and every way of signing in. */
export function useSession() {
  return { me, checked, error, household, load, enter, signOut, deleteAccount, sessionEnded };
}
