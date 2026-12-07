import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
      <span className="grid h-8 w-9 text-sm place-items-center rounded-lg bg-primary text-primary-foreground">CP</span>
      <span className="hidden sm:inline">Compara Peptidos</span>
    </Link>
  );
}

export function Header() {
  const nav = "text-sm font-medium text-muted-foreground hover:text-foreground [&.active]:text-foreground";
  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav className="flex items-center gap-4 sm:gap-6">
          <Link to="/products" search={{ q: "" }} className={nav}>Products</Link>
          <Link to="/vendors" className={nav}>Vendors</Link>
          <Link to="/blog" className={nav}>Blog</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t bg-secondary/50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-muted-foreground sm:grid-cols-2">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm">Independent price comparison for research peptides. Products are for laboratory research use only.</p>
        </div>
        <div className="sm:text-right">
          <p>We may earn a commission when you buy through links on this site.</p>
          <Link to="/admin" className="mt-2 inline-block hover:text-foreground">Admin</Link>
        </div>
      </div>
    </footer>
  );
}
