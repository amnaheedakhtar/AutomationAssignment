import { z } from 'zod';

/**
 * The site's API returns HTTP 200 with a JSON body whose `responseCode`
 * carries the business status. Schemas are deliberately permissive about
 * extra fields (third-party site may add some) but strict about what we assert.
 */
export const ProductSchema = z.object({
  id: z.number(),
  name: z.string().min(1),
  price: z.string().regex(/\d/),
  brand: z.string().min(1),
  category: z.object({
    usertype: z.object({ usertype: z.string() }),
    category: z.string(),
  }),
});

export const ProductsListSchema = z.object({
  responseCode: z.literal(200),
  products: z.array(ProductSchema).min(1),
});

export const SearchResultSchema = z.object({
  responseCode: z.literal(200),
  products: z.array(ProductSchema),
});

export const BrandsListSchema = z.object({
  responseCode: z.literal(200),
  brands: z.array(z.object({ id: z.number(), brand: z.string().min(1) })).min(1),
});

export const MessageSchema = z.object({
  responseCode: z.number(),
  message: z.string(),
});

export const UserDetailSchema = z.object({
  responseCode: z.literal(200),
  user: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
    title: z.string().optional(),
    first_name: z.string(),
    last_name: z.string(),
    company: z.string().optional(),
    address1: z.string(),
    address2: z.string().optional(),
    country: z.string(),
    state: z.string(),
    city: z.string(),
    zipcode: z.string(),
  }),
});

export type Product = z.infer<typeof ProductSchema>;
export type UserDetail = z.infer<typeof UserDetailSchema>['user'];
