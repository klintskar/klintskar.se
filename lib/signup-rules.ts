// What a new account may contain. Used by the form for hints and by the server, which is the one that decides.

export type SignupField = "name" | "username" | "email" | "password";
export type SignupValues = Record<SignupField, string>;

export const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

// Names that could make somebody look like the owner of the site
const RESERVED = /admin|klintsk|moderator|support|webmaster/;
const RESERVED_EXACT = new Set(["root", "system", "server", "owner", "staff", "jacob", "null", "undefined", "api", "bilum"]);
const COMMON_PASSWORDS = new Set([
  "password", "passwort", "lösenord", "losenord", "qwerty", "qwertyuiop", "asdfghjkl", "letmein", "welcome",
  "minecraft", "iloveyou", "abcdefghijkl", "abcdefghijklm", "hejhej", "hejhejhej", "sommar", "klintskar", "dragontopia", "bilum",
]);

/** Everything must be plain text and nothing else may be sent along. */
export function readSignup(body: unknown): { values: SignupValues; trap: boolean } | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  const allowed = ["name", "username", "email", "password", "website"];
  if (Object.keys(input).some((key) => !allowed.includes(key))) return null;
  if (allowed.some((key) => typeof input[key] !== "string" || (input[key] as string).length > 300)) return null;
  return {
    values: {
      name: (input.name as string).normalize("NFC").trim().replace(/ +/g, " "),
      username: (input.username as string).trim().toLowerCase(),
      email: (input.email as string).trim().toLowerCase(),
      password: input.password as string,
    },
    // A field that people cannot see. Only a program fills it in.
    trap: input.website !== "",
  };
}

export function checkSignup({ name, username, email, password }: SignupValues): { field: SignupField; error: string } | null {
  if (!/^\p{L}[\p{L}\p{M} '’-]{1,49}$/u.test(name)) {
    return { field: "name", error: "Use 2–50 letters. Spaces, hyphens and apostrophes are also fine." };
  }
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(username)) {
    return { field: "username", error: "Use 3–20 characters: a–z, numbers and underscores. Start with a letter." };
  }
  if (RESERVED.test(username) || RESERVED_EXACT.has(username)) {
    return { field: "username", error: "That username is reserved. Choose another one." };
  }
  if (
    email.length > 254 ||
    email.includes("..") ||
    !/^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9_%+-])?@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(email)
  ) {
    return { field: "email", error: "Enter a valid email address." };
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH || /\p{Cc}/u.test(password)) {
    return { field: "password", error: "Use at least 12 characters." };
  }
  const lowered = password.toLowerCase();
  const mailbox = email.split("@")[0];
  if (lowered.includes(username) || (mailbox.length > 3 && lowered.includes(mailbox))) {
    return { field: "password", error: "The password must not contain your username or email." };
  }
  if (new Set(lowered).size < 6 || COMMON_PASSWORDS.has(lowered.replace(/[^\p{L}]/gu, "")) || /^\d+$/.test(password)) {
    return { field: "password", error: "That password is too easy to guess. Try a few random words." };
  }
  return null;
}
