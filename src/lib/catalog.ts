import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const productsQuery = () =>
  queryOptions({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, slug, name, category, description, prices(price, in_stock)")
        .order("name");
      if (error) throw error;
      return data.map((p) => {
        const nums = p.prices.map((x) => Number(x.price));
        return { ...p, lowest: nums.length ? Math.min(...nums) : null, offers: nums.length };
      });
    },
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, prices(id, size, price, in_stock, updated_at, vendors(slug, name, rating, ships_from, coupon_code))")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return { ...data, prices: [...data.prices].sort((a, b) => Number(a.price) - Number(b.price)) };
    },
  });

export const vendorsQuery = () =>
  queryOptions({
    queryKey: ["vendors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("vendors").select("*, prices(id)").order("rating", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const vendorQuery = (slug: string) =>
  queryOptions({
    queryKey: ["vendor", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vendors")
        .select("*, prices(id, size, price, in_stock, products(slug, name, category))")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export const postsQuery = () =>
  queryOptions({
    queryKey: ["posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, slug, title, excerpt, published_at")
        .eq("published", true)
        .order("published_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const postQuery = (slug: string) =>
  queryOptions({
    queryKey: ["post", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("blog_posts").select("*").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export const money = (n: number | string) => `$${Number(n).toFixed(2)}`;
export const goUrl = (priceId: string) => `/api/public/go/${priceId}`;

export function seo(title: string, description: string) {
  return [
    { title: `${title} | Compara Peptidos` },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ];
}
