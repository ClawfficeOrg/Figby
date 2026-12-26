import { createFileRoute } from "@tanstack/react-router";
import { Reader, metadata } from "../reader";
export const Route = createFileRoute("/")({
  head: () => metadata("introduction"),
  component: () => <Reader slug="introduction" />,
});
