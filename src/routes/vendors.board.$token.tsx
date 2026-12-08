import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { money } from "@/lib/money";

export const Route = createFileRoute("/vendors/board/$token")({
  head: () => ({ meta: [{ title: "Shop visits | Compara Peptidos" }, { name: "robots", content: "noindex" }] }),
  component: Board,
});

type BoardOrder = {
  orderId: string;
  productTotal: number;
  currency: "COP" | "USD";
  orderedAt: string;
  source: "shop" | "import";
};

type BoardBody = {
  shop: string;
  coupon: string | null;
  sponsoredUntil: string | null;
  clicks: number;
  clicks7: number;
  orders?: BoardOrder[];
};

function Board() {
  const { token } = Route.useParams();
  const [body, setBody] = useState<BoardBody | null>(null);
  const [message, setMessage] = useState("Loading…");

  useEffect(() => {
    let active = true;
    void fetch(`/api/public/vendor-board/${token}`)
      .then(async (response) => {
        const payload = (await response.json()) as BoardBody & { message?: string };
        if (!active) return;
        if (!response.ok) {
          setMessage(payload.message ?? "This page is not available.");
          return;
        }
        setBody(payload);
        setMessage("");
      })
      .catch(() => {
        if (active) setMessage("This page could not be loaded.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-3xl font-bold">{body?.shop ?? "Shop visits"}</h1>
      {message && <p className="mt-4 text-muted-foreground">{message}</p>}
      {body && (
        <div className="mt-8 space-y-4">
          <Stat label="Visits in the last 7 days" value={String(body.clicks7)} />
          <Stat label="Visits in the latest 1,000" value={String(body.clicks)} />
          <Stat label="Code on your rows" value={body.coupon ?? "None stored"} />
          <Stat label="Sponsored through" value={body.sponsoredUntil ?? "Not set"} />
          <Orders orders={body.orders ?? []} />
          <p className="text-sm text-muted-foreground">Visits are clicks from Compara Peptidos. Orders are sales that used the code, sent by the shop checkout or added in Admin. A visit is not an order.</p>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function Orders({ orders }: { orders: BoardOrder[] }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-sm text-muted-foreground">Latest reported orders</p>
      <p className="mt-1 text-2xl font-bold">{orders.length}</p>
      {orders.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No orders have been reported for this code yet.</p>}
      <ul className="mt-3 space-y-2">
        {orders.map((order) => (
          <li key={`${order.orderedAt}-${order.orderId}`} className="flex flex-wrap justify-between gap-2 text-sm">
            <span>{order.orderedAt} · Order {order.orderId}</span>
            <span className="font-medium">{order.currency === "USD" ? `USD ${money(order.productTotal)}` : money(order.productTotal)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
