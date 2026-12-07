import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { featuredColumnMissing, type FeaturedVendor } from "@/lib/featured";

type QueryError = { message: string; code?: string };

type LooseQuery = PromiseLike<{ data: unknown; error: QueryError | null }> & {
  eq: (column: string, value: boolean) => LooseQuery;
  order: (column: string) => LooseQuery;
};

type LooseClient = {
  from: (table: "vendors") => {
    select: (columns: string) => LooseQuery;
    update: (values: { featured: boolean }) => {
      eq: (column: "id", value: string) => PromiseLike<{ error: QueryError | null }>;
    };
    insert: (values: Record<string, unknown>) => PromiseLike<{ error: QueryError | null }>;
  };
};

const client = supabase as unknown as LooseClient;

export function featuredVendorsQuery() {
  return queryOptions({
    queryKey: ["featured-vendors"],
    staleTime: 60_000,
    queryFn: () => loadFeaturedVendors(),
  });
}

export async function featuredVendorSlugs(): Promise<Set<string>> {
  const result = await client.from("vendors").select("slug, featured").eq("featured", true).order("name");
  if (result.error) {
    if (featuredColumnMissing(result.error)) return new Set();
    throw new Error(result.error.message);
  }
  return new Set(asRows(result.data).map((row) => text(row, "slug")).filter(Boolean));
}

export async function loadFeaturedVendors(): Promise<FeaturedVendor[]> {
  const result = await client.from("vendors").select("id, slug, name, description, ships_from").eq("featured", true).order("name");
  if (result.error) {
    if (featuredColumnMissing(result.error)) return [];
    throw new Error(result.error.message);
  }
  return asRows(result.data).flatMap((row) => {
    const id = text(row, "id");
    const slug = text(row, "slug");
    const name = text(row, "name");
    if (!id || !slug || !name) return [];
    return [{ id, slug, name, description: text(row, "description"), shipsFrom: text(row, "ships_from") }];
  });
}

export async function setVendorFeatured(id: string, featured: boolean): Promise<string | null> {
  const result = await client.from("vendors").update({ featured }).eq("id", id);
  if (!result.error) return null;
  if (featuredColumnMissing(result.error)) return "The featured flag is not on the vendors table yet.";
  return "Couldn't update the featured flag.";
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object");
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return typeof value === "string" ? value : "";
}
