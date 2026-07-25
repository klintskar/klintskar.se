import { createHmac } from "node:crypto";
import {
  hash,
  type Options,
  verify,
} from "@node-rs/argon2";

const passwordOptions: Options = {
  algorithm: 2, // Argon2id
  memoryCost: 65_536, // 64 MiB
  timeCost: 3,
  parallelism: 4,
  outputLen: 32,
};

function pepperPassword(password: string) {
  const pepper = process.env.PASSWORD_PEPPER;

  if (!pepper) {
    throw new Error("PASSWORD_PEPPER is not configured.");
  }

  return createHmac("sha256", pepper)
    .update(password, "utf8")
    .digest("base64url");
}

export async function hashPassword(password: string) {
  return hash(pepperPassword(password), passwordOptions);
}

export async function verifyPassword(data: {
  password: string;
  hash: string;
}) {
  return verify(data.hash, pepperPassword(data.password), passwordOptions);
}