import type { TemplateApi } from "./api.js";

import { z } from "zod";

/** Parses an Item as returned by the service, coercing the timestamp strings to Date. */
export const ItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().optional(),
  createdAt: z.iso.datetime().transform((value) => new Date(value)),
  updatedAt: z.iso.datetime().transform((value) => new Date(value)),
});

/** An Item resource held by the template service. */
export type Item = z.infer<typeof ItemSchema>;

/** A page of Items, newest first, with how many exist in all. */
export const ItemPageSchema = z.object({
  items: z.array(ItemSchema),
  total: z.int(),
});

/** The value {@link ItemPageSchema} validates. */
export type ItemPage = z.infer<typeof ItemPageSchema>;

/**
 * Creates a new Item and returns the stored record. Throws on HTTP 422 for a blank name, or for a name or
 * description over its length limit.
 */
export async function itemCreate(api: TemplateApi, name: string, description?: string): Promise<Item> {
  return await api.fetch("/v0/items", ItemSchema, { method: "POST", json: { name, description } });
}

/** Fetches a single Item by ID. Throws on HTTP 404 for an unknown ID, and on 400 for one that is not a UUID. */
export async function itemGet(api: TemplateApi, id: string): Promise<Item> {
  const params = new URLSearchParams({ id });
  return await api.fetch(`/v0/item?${params.toString()}`, ItemSchema, { method: "GET" });
}

/**
 * Lists a page of Items newest first, with their total. The server sends 20 at most when limit is
 * omitted. Raise offset by the page size to read the next page. Throws on HTTP 422 for a limit over 100, or for
 * a negative limit or offset.
 */
export async function itemList(api: TemplateApi, limit?: number, offset?: number): Promise<ItemPage> {
  const params = new URLSearchParams();
  if (limit) params.set("limit", `${limit}`);
  if (offset) params.set("offset", `${offset}`);
  return await api.fetch(`/v0/items?${params.toString()}`, ItemPageSchema, { method: "GET" });
}

/**
 * Updates an existing Item and returns the stored record. Throws on HTTP 404 for an unknown ID, on 400 for one
 * that is not a UUID, and on 422 for a blank name, or for a name or description over its length limit.
 */
export async function itemUpdate(api: TemplateApi, id: string, name: string, description?: string): Promise<Item> {
  return await api.fetch("/v0/item", ItemSchema, { method: "PUT", json: { id, name, description } });
}

/**
 * Deletes an Item by ID and returns the record that was removed. Throws on HTTP 404 for an unknown ID, and on
 * 400 for one that is not a UUID.
 */
export async function itemDelete(api: TemplateApi, id: string): Promise<Item> {
  const params = new URLSearchParams({ id });
  return await api.fetch(`/v0/item?${params.toString()}`, ItemSchema, { method: "DELETE" });
}
