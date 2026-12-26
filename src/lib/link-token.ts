import { randomBytes } from "node:crypto";

/** 256 random bits: the token is the only key to a prospect link or shared summary, so it must be impossible to guess. */
export const newToken = () => randomBytes(32).toString("base64url");

export const isToken = (v: string) => /^[\w-]{40,64}$/.test(v);
