"use client";
import { useEffect } from "react";

/** Tells the server that this link was opened. */
export function NoteOpened({ token }: { token: string }) {
  useEffect(() => {
    fetch(`/api/opened/${token}`, { method: "POST" }).catch(() => {});
  }, [token]);
  return null;
}
