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
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <Logo />
        <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 sm:gap-6">
          <Link to="/products" search={{ q: "" }} className={nav}>Products</Link>
          <Link to="/vendors" className={nav}>Vendors</Link>
          <Link to="/vendors/apply" className={nav}>Claim a shop</Link>
          <Link to="/guides" className={nav}>Guides</Link>
          <Link to="/reconstitution" className={nav}>Calculator</Link>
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
        <nav className="flex flex-col gap-2 sm:items-end sm:text-right">
          <p>We may earn a commission when you buy through links on this site.</p>
          <Link to="/terms" className="hover:text-foreground">Terms</Link>
          <Link to="/privacy-policy" className="hover:text-foreground">Privacy</Link>
          <Link to="/reconstitution" className="hover:text-foreground">Reconstitution calculator</Link>
          <Link to="/research-disclaimer" className="hover:text-foreground">Research disclaimer</Link>
          <Link to="/affiliate-disclosure" className="hover:text-foreground">Affiliate disclosure</Link>
          <Link to="/admin" className="hover:text-foreground">Admin</Link>
        </nav>
      </div>
    </footer>
  );
}
