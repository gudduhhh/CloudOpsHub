import { createFileRoute, redirect } from "@tanstack/react-router";

// Signed-in people open on the overview; everyone else starts at sign-in.
export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    throw redirect({ to: context.session ? "/dashboard" : "/login" });
  },
});
