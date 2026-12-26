import { createFileRoute, notFound } from "@tanstack/react-router";
import { Reader, metadata } from "../reader";
import { pages } from "../content";
export const Route = createFileRoute("/$slug")({
  loader: ({ params }) => {
    if (
      !pages.some((p) => p.slug === params.slug) ||
      params.slug === "introduction"
    )
      throw notFound();
  },
  head: ({ params }) => metadata(params.slug),
  component: Article,
});
function Article() {
  return <Reader slug={Route.useParams().slug} />;
}
