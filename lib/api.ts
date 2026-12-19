import "server-only";
import { NextResponse } from "next/server";

type Handler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** Turns unexpected errors into JSON the uploader can show, instead of a bare 500. */
export function withErrors<A extends unknown[]>(handler: Handler<A>): Handler<A> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (err) {
      console.error(err);
      const message = (err as Error)?.message ?? "";
      const friendly = message.startsWith("Missing env var")
        ? `Server is not configured: ${message}`
        : "Something went wrong on the server. Please try again.";
      return NextResponse.json({ error: friendly }, { status: 500 });
    }
  };
}
