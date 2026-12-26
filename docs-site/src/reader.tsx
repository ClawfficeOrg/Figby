import { useEffect, useState, useRef } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  Download,
  Rocket,
  Search,
  Sun,
  Moon,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Menu,
  X,
  PanelLeft,
  Layers3,
  SlidersHorizontal,
  Image,
  Type,
  PencilRuler,
  Brush,
  Move,
  RotateCw,
  SquareDashed,
  Lasso,
  CircleDashed,
  Pentagon,
  PaintBucket,
  Slash,
  Eraser,
  Pipette,
  SprayCan,
  Sparkles,
  Lightbulb,
  Grid3X3,
  Film,
  WandSparkles,
  Workflow,
  Orbit,
  Share,
  Terminal,
  Braces,
  Settings,
  Keyboard,
  Copy,
  Check,
  List,
  FileText,
  Box,
  Grid2X2,
  Monitor,
  SquareTerminal,
  GraduationCap,
  Hash,
  type LucideIcon,
} from "lucide-react";
import { pages, groups, find, pathFor, type Page } from "./content";
import { SplitButton } from "./workspace";
import { Player } from "./player";
import clips from "./clips.json";
const repo = "https://github.com/ClawfficeOrg/Figby";
const tutorial = pages.filter((p) => p.group === "Tutorials");
const icon: Record<string, LucideIcon> = {
  introduction: BookOpen,
  installation: Download,
  quickstart: Rocket,
  workspace: PanelLeft,
  "font-editor": Type,
  canvas: SlidersHorizontal,
  layers: Layers3,
  images: Image,
  brush: Brush,
  move: Move,
  rotate: RotateCw,
  marquee: SquareDashed,
  lasso: Lasso,
  circle: CircleDashed,
  polygon: Pentagon,
  fill: PaintBucket,
  line: Slash,
  eraser: Eraser,
  eyedropper: Pipette,
  spray: SprayCan,
  text: Type,
  emitter: Sparkles,
  lighting: Lightbulb,
  braille: Grid3X3,
  timeline: Film,
  "layer-effects": WandSparkles,
  graph: Workflow,
  "fx-scripts": Braces,
  particles: Orbit,
  export: Share,
  cli: Terminal,
  templates: Braces,
  settings: Settings,
  shortcuts: Keyboard,
  tutorials: GraduationCap,
  examples: Grid2X2,
  "import-font": Type,
  banner: FileText,
  layout: PencilRuler,
  motion: Sparkles,
  app: Monitor,
};
function NavIcon({ slug }: { slug: string }) {
  const Icon = icon[slug] || Box;
  return <Icon />;
}
function Go({
  slug,
  children,
  ...props
}: {
  slug: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return slug === "introduction" ? (
    <Link {...props} to="/">
      {children}
    </Link>
  ) : (
    <Link {...props} to="/$slug" params={{ slug }}>
      {children}
    </Link>
  );
}
const heading = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export function metadata(slug: string) {
  const p = find(slug);
  return {
    meta: [
      {
        title: p
          ? slug === "introduction"
            ? "Figby documentation"
            : p.title + " · Figby docs"
          : "Page not found",
      },
      { name: "description", content: p?.intro || "" },
    ],
    links: [
      { rel: "canonical", href: "https://figby.clawffice.org" + pathFor(slug) },
    ],
  };
}
function Code({ code }: { code: string }) {
  const [copied, show] = useState(false);
  return (
    <div className="code">
      <button
        title={copied ? "Copied" : "Copy code"}
        aria-label="Copy code"
        onClick={async (e) => {
          const target = e.currentTarget;
          try {
            await navigator.clipboard.writeText(code);
            show(true);
            setTimeout(() => show(false), 1600);
          } catch {
            const range = document.createRange();
            range.selectNodeContents(target.nextElementSibling!);
            window.getSelection()?.selectAllChildren(range.startContainer);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
      </button>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
function SearchBox({ close }: { close: () => void }) {
  const [term, setTerm] = useState(""),
    [selected, highlight] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    modal.current?.showModal();
    const node = modal.current;
    return () => node?.close();
  }, []);
  const query = term.toLowerCase().trim();
  const results = pages
    .map((p) => ({
      p,
      rank: p.title.toLowerCase().includes(query)
        ? 0
        : (p.group + " " + p.intro + " " + p.slug).toLowerCase().includes(query)
          ? 1
          : JSON.stringify(p.sections).toLowerCase().includes(query)
            ? 2
            : 3,
    }))
    .filter((h) => h.rank < 3)
    .sort((a, b) => a.rank - b.rank);
  useEffect(() => {
    modal.current
      ?.querySelector('[data-picked="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected, term]);
  return (
    <dialog
      className="searchbox"
      ref={modal}
      aria-label="Documentation search"
      onCancel={close}
      onClick={(e) => {
        if (e.target === modal.current) close();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          highlight(
            Math.max(
              0,
              Math.min(
                results.length - 1,
                selected + (e.key === "ArrowDown" ? 1 : -1),
              ),
            ),
          );
        }
        if (e.key === "Enter")
          modal.current
            ?.querySelector<HTMLAnchorElement>('[data-picked="true"] a')
            ?.click();
      }}
    >
      <div>
        <label>
          <Search />
          <input
            autoFocus
            placeholder="Search docs, tools and tutorials…"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              highlight(0);
            }}
          />
          <button onClick={close}>Esc</button>
        </label>
        <div className="matches">
          {results.map(({ p }, i) => (
            <div
              key={p.slug}
              data-picked={i === selected}
              onMouseMove={() => highlight(i)}
            >
              <Go slug={p.slug} onClick={close}>
                <NavIcon slug={p.slug} />
                {p.title}
                <small>{p.group}</small>
              </Go>
            </div>
          ))}
          {results.length === 0 && (
            <p>No results. Try “font”, “layer” or “export”.</p>
          )}
        </div>
      </div>
    </dialog>
  );
}
function Group({
  name,
  current,
  close,
}: {
  name: string;
  current: Page;
  close: () => void;
}) {
  const [open, toggle] = useState(
    name !== "Drawing tools" || current.group === name,
  );
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (current.group === name) toggle(true);
  }, [name, current]);
  useEffect(() => {
    const selected = active.current;
    if (selected && selected.offsetTop > window.innerHeight - 130) {
      selected
        .closest("aside")
        ?.scrollTo(0, selected.offsetTop - window.innerHeight / 2);
    }
  }, [current, open]);
  return (
    <div className="navgroup">
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        {name}
        <ChevronDown />
      </button>
      {open &&
        pages
          .filter((p) => p.group === name)
          .map((p) => {
            const row = (
              <>
                <NavIcon slug={p.slug} />
                {p.title}
                {p.key && <kbd>{p.key.toLowerCase()}</kbd>}
              </>
            );
            return current === p ? (
              <a
                key={p.slug}
                ref={active}
                aria-current="page"
                href={pathFor(p.slug)}
                onClick={(e) => {
                  e.preventDefault();
                  close();
                  document.querySelector(".layout")?.scrollTo(0, 0);
                  window.scrollTo(0, 0);
                }}
              >
                {row}
              </a>
            ) : (
              <Go key={p.slug} slug={p.slug} onClick={close}>
                {row}
              </Go>
            );
          })}
    </div>
  );
}
function Header({
  open,
  search,
  slug,
}: {
  open: () => void;
  search: () => void;
  slug: string;
}) {
  const [light, set] = useState(false);
  useEffect(() => set(document.documentElement.dataset.theme === "light"), []);
  function theme() {
    const next = light ? "dark" : "light";
    set(!light);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.figbyTheme = next;
    } catch {}
  }
  const current = find(slug);
  return (
    <header>
      <div className="top">
        <button
          className="hamburger"
          aria-label="Open navigation"
          onClick={open}
        >
          <Menu />
        </button>
        <Go className="logo" slug="introduction">
          <img src="/mark.svg" alt="" />
          Figby
        </Go>
        <a
          href={repo + "/blob/astra-redesign/CHANGELOG.md"}
          className="version"
          title="Changelog"
        >
          v6.8.0
        </a>
        <nav>
          {[
            ["introduction", "Docs"],
            ["tutorials", "Tutorials"],
            ["examples", "Examples"],
          ].map(([path, title], i) => (
            <Go
              key={title}
              slug={path}
              className={
                (
                  i === 0
                    ? !["Tutorials", "Examples"].includes(current.group)
                    : current.group === title
                )
                  ? "here"
                  : ""
              }
            >
              {title}
            </Go>
          ))}
        </nav>
        <button
          className="search"
          onClick={search}
          aria-label="Search documentation"
        >
          <Search />
          <span>Search docs...</span>
          <kbd>⌘ K</kbd>
        </button>
        <SplitButton />
        <a href={repo} aria-label="GitHub repository" className="git">
          <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
            <path d="M12 .7a11.6 11.6 0 0 0-3.66 22.6c.58.1.79-.25.79-.56v-2.15c-3.24.7-3.92-1.37-3.92-1.37-.53-1.35-1.3-1.71-1.3-1.71-1.06-.72.08-.71.08-.71 1.17.08 1.79 1.2 1.79 1.2 1.03 1.8 2.72 1.28 3.39.98.1-.76.4-1.28.74-1.58-2.58-.29-5.3-1.29-5.3-5.74 0-1.27.45-2.31 1.2-3.13-.12-.29-.52-1.47.11-3.08 0 0 .98-.32 3.2 1.2a11 11 0 0 1 5.82 0c2.22-1.52 3.2-1.2 3.2-1.2.63 1.61.23 2.79.11 3.08.75.82 1.2 1.86 1.2 3.13 0 4.46-2.72 5.44-5.31 5.73.42.36.79 1.07.79 2.16v3.19c0 .31.21.67.8.56A11.6 11.6 0 0 0 12 .7Z" />
          </svg>
        </a>
        <button
          title="Toggle colour theme"
          onClick={theme}
          aria-label="Toggle theme"
        >
          {light ? <Moon /> : <Sun />}
        </button>
      </div>
    </header>
  );
}
function Cards() {
  return (
    <div className="cards">
      {(
        [
          [
            "installation",
            "Install Figby",
            "Set up the CLI and editor.",
            "terminal",
          ],
          ["tutorials", "Build a TUI", "Make a flight console.", "planet"],
          ["brush", "Explore tools", "Try all 16 drawing tools.", "pencil"],
        ] as const
      ).map(([slug, name, note, art]) => (
        <Go slug={slug} key={slug}>
          <img src={"/" + art + ".svg"} alt="" />
          <ArrowRight />
          <strong>{name}</strong>
          <span>{note}</span>
        </Go>
      ))}
    </div>
  );
}
function Extra({ page }: { page: Page }) {
  if (page.slug === "introduction") return <Cards />;
  if (page.slug === "tutorials")
    return (
      <div className="lessons">
        {tutorial.slice(1).map((p, i) => (
          <Go key={p.slug} slug={p.slug}>
            <b>0{i + 1}</b>
            <div>
              <strong>{p.title}</strong>
              <span>{p.intro}</span>
            </div>
            <ArrowRight />
          </Go>
        ))}
      </div>
    );
  if (page.slug === "examples")
    return (
      <div className="examples">
        {["canvas", "graph", "layer-effects", "app"].map((slug, i) => (
          <Go slug={slug} key={slug}>
            <img
              loading="lazy"
              src={"/clips/" + find(slug).clip + ".png"}
              alt=""
            />
            <strong>
              {
                [
                  "Paint a harbour",
                  "Edit a sweep",
                  "Play three effects",
                  "Run Orbit",
                ][i]
              }
              <ArrowRight />
            </strong>
          </Go>
        ))}
      </div>
    );
  return null;
}
export function Reader({ slug }: { slug: string }) {
  const page = find(slug);
  const home = slug === "introduction";
  const [search, setSearch] = useState(false),
    [menu, setMenu] = useState(false);
  const [active, current] = useState(0);
  const index = pages.indexOf(page);
  const next = pages[index + 1],
    prev = pages[index - 1];
  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [slug]);
  useEffect(() => {
    const navigate = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("#figby-web")) return;
      if (e.key === "Escape") setMenu(false);
      if (
        ((e.metaKey || e.ctrlKey) && e.key === "k") ||
        (!search && e.key === "/")
      ) {
        e.preventDefault();
        setSearch(true);
      }
    };
    function scroll() {
      const titles = [...document.querySelectorAll("article h2")];
      current(
        window.innerHeight + scrollY >=
          document.documentElement.scrollHeight - 4
          ? titles.length - 1
          : Math.max(
              0,
              titles.filter((h) => h.getBoundingClientRect().top < 150).length -
                1,
            ),
      );
    }
    scroll();
    window.addEventListener("keydown", navigate);
    window.addEventListener("scroll", scroll);
    return () => {
      window.removeEventListener("keydown", navigate);
      window.removeEventListener("scroll", scroll);
    };
  }, [slug, search]);
  return (
    <>
      <Header
        slug={slug}
        open={() => setMenu(true)}
        search={() => setSearch(true)}
      />
      {search && <SearchBox close={() => setSearch(false)} />}
      <div className="layout" data-scroll-restoration-id="reader">
        {menu && (
          <button
            className="scrim"
            aria-label="Close navigation"
            onClick={() => setMenu(false)}
          />
        )}
        <aside className={menu ? "visible" : ""}>
          <div className="mobile">
            <b>Navigation</b>
            <button onClick={() => setMenu(false)} aria-label="Close">
              <X />
            </button>
          </div>
          {groups.map((name) => (
            <Group
              key={name}
              name={name}
              current={page}
              close={() => setMenu(false)}
            />
          ))}
        </aside>
        <main>
          <article>
            <div className="crumb">
              {page.group}
              {page.group === "Tutorials" &&
                page !== tutorial[0] &&
                "   /   Part " + tutorial.indexOf(page) + " of 5"}
            </div>
            <h1>
              {home ? "Figby documentation" : page.title}
              {page.key && <kbd>{page.key.toLowerCase()}</kbd>}
            </h1>
            <p className="lede">{page.intro}</p>
            {home && (
              <p>
                Figby carries that idea into a Rust editor for banners, drawings
                and animation. Read the{" "}
                <a
                  className="origin-link"
                  href={repo + "/blob/astra-redesign/figlet.6#L993"}
                >
                  original FIGlet manual
                </a>{" "}
                or open Figby Web to try it here.
              </p>
            )}
            <Player
              key={slug}
              clip={page.clip}
              label={home ? "Figby at dusk" : page.title + " walkthrough"}
            />
            {slug === "settings" && (
              <a className="get" href="/clips/controls.gif">
                <ArrowUpRight />
                Watch all three control layouts (GIF)
              </a>
            )}
            {page.file && (
              <a className="get" href={page.file} download>
                <Download />
                Download {page.file.split("/").pop()}
              </a>
            )}
            {page.sections.map(({ title, body, code }, i) => (
              <section key={title}>
                <h2 id={heading(title)}>
                  <a href={"#" + heading(title)}>
                    {title}
                    <Hash />
                  </a>
                </h2>
                <p>{body}</p>
                {code && <Code code={code} />}
                {home && i === 1 && (
                  <Player clip="hello" label="Render your first Figby banner" />
                )}
                {i === 0 && <Extra page={page} />}
              </section>
            ))}
            <div className="pages">
              {prev && (
                <Go slug={prev.slug}>
                  <ArrowLeft /> {prev.title}
                </Go>
              )}
              {next && (
                <Go slug={next.slug}>
                  {next.title} <ArrowRight />
                </Go>
              )}
            </div>
          </article>
        </main>
        <div className="toc">
          <strong>
            <List />
            On this page
          </strong>
          {page.sections.map(({ title }, i) => (
            <a
              className={active === i ? "active" : ""}
              key={title}
              href={"#" + heading(title)}
            >
              {title}
            </a>
          ))}
          <div className="more">
            <a
              href={
                home
                  ? "/dusk.cast"
                  : "/media/" + clips[page.clip].source + ".cast"
              }
              download
            >
              <Download />
              Download cast
            </a>
            <a href={repo + "/edit/astra-redesign/docs-site/src/content.ts"}>
              <PencilRuler />
              Edit this page
              <ArrowUpRight />
            </a>
            <a href={repo + "/issues/new"}>
              <SquareTerminal />
              Report an issue
              <ArrowUpRight />
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
