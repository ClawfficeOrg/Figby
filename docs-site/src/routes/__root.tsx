import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import "../style.css";
import { Workspace } from "../workspace";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width,initial-scale=1" },
    ],
    links: [{ rel: "icon", href: "/mark.svg" }],
  }),
  shellComponent: Shell,
  component: Workspace,
  notFoundComponent: () => (
    <main>
      <h1>Page not found</h1>
      <a href="/">Back to Figby documentation</a>
    </main>
  ),
});
function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.figbyTheme==='light')document.documentElement.dataset.theme='light'}catch{}",
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
