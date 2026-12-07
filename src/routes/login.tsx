import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Admin sign in | Compara Peptidos" }, { name: "robots", content: "noindex" }] }),
  component: Login,
});

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return void toast.error(error.message);
    void navigate({ to: "/admin" });
  }
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <h1 className="font-display text-2xl font-bold">Admin sign in</h1>
      <p className="mt-2 text-sm text-muted-foreground">Accounts are issued by an administrator. Public registration is closed.</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" className="w-full rounded-xl border bg-card px-4 py-2.5" />
        <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" className="w-full rounded-xl border bg-card px-4 py-2.5" />
        <button className="w-full rounded-xl bg-primary py-2.5 font-semibold text-primary-foreground">Sign in</button>
      </form>
    </div>
  );
}
