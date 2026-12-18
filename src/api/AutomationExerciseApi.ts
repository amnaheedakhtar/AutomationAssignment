import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { ZodType } from 'zod';
import type { UserData } from '../data/user';
import type { UserDetail } from './schemas';
import {
  BrandsListSchema,
  MessageSchema,
  ProductsListSchema,
  SearchResultSchema,
  UserDetailSchema,
} from './schemas';

export interface ApiResult<T> {
  httpStatus: number;
  body: T;
}

/** Typed client for https://automationexercise.com/api_list (APIs 1–14). */
export class AutomationExerciseApi {
  constructor(private readonly request: APIRequestContext) {}

  /** Bodies are JSON even when Content-Type is text/html, so parse text. */
  private async parse<T>(res: APIResponse, schema: ZodType<T>): Promise<ApiResult<T>> {
    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`API ${res.url()} returned non-JSON body (HTTP ${res.status()}): ${text.slice(0, 200)}`);
    }
    return { httpStatus: res.status(), body: schema.parse(json) };
  }

  // API 1 / 2
  getProducts() {
    return this.request.get('/api/productsList').then((r) => this.parse(r, ProductsListSchema));
  }
  postProducts() {
    return this.request.post('/api/productsList').then((r) => this.parse(r, MessageSchema));
  }

  // API 3 / 4
  getBrands() {
    return this.request.get('/api/brandsList').then((r) => this.parse(r, BrandsListSchema));
  }
  putBrands() {
    return this.request.put('/api/brandsList').then((r) => this.parse(r, MessageSchema));
  }

  // API 5 / 6
  searchProducts(term: string) {
    return this.request
      .post('/api/searchProduct', { form: { search_product: term } })
      .then((r) => this.parse(r, SearchResultSchema));
  }
  searchProductsWithoutParam() {
    return this.request.post('/api/searchProduct').then((r) => this.parse(r, MessageSchema));
  }

  // API 7 / 8 / 9 / 10
  verifyLogin(email: string, password: string) {
    return this.request
      .post('/api/verifyLogin', { form: { email, password } })
      .then((r) => this.parse(r, MessageSchema));
  }
  verifyLoginWithoutEmail(password: string) {
    return this.request
      .post('/api/verifyLogin', { form: { password } })
      .then((r) => this.parse(r, MessageSchema));
  }
  deleteVerifyLogin() {
    return this.request.delete('/api/verifyLogin').then((r) => this.parse(r, MessageSchema));
  }

  // API 11 / 12 / 13 / 14
  createAccount(user: UserData) {
    return this.request
      .post('/api/createAccount', { form: toForm(user) })
      .then((r) => this.parse(r, MessageSchema));
  }
  deleteAccount(email: string, password: string) {
    return this.request
      .delete('/api/deleteAccount', { form: { email, password } })
      .then((r) => this.parse(r, MessageSchema));
  }
  updateAccount(user: UserData) {
    return this.request
      .put('/api/updateAccount', { form: toForm(user) })
      .then((r) => this.parse(r, MessageSchema));
  }
  getUserByEmail(email: string) {
    return this.request
      .get('/api/getUserDetailByEmail', { params: { email } })
      .then((r) => this.parse(r, UserDetailSchema.or(MessageSchema)));
  }

  /** API 14 for an account that must exist; throws a clear error otherwise. */
  async getExistingUser(email: string): Promise<UserDetail> {
    const res = await this.getUserByEmail(email);
    if (!('user' in res.body)) {
      throw new Error(`API 14: expected user record, got responseCode ${res.body.responseCode} (${res.body.message})`);
    }
    return res.body.user;
  }
}

function toForm(u: UserData): Record<string, string> {
  return {
    name: u.name,
    email: u.email,
    password: u.password,
    title: u.title,
    birth_date: u.birthDay,
    birth_month: u.birthMonth,
    birth_year: u.birthYear,
    firstname: u.firstName,
    lastname: u.lastName,
    company: u.company,
    address1: u.address1,
    address2: u.address2,
    country: u.country,
    zipcode: u.zipcode,
    state: u.state,
    city: u.city,
    mobile_number: u.mobileNumber,
  };
}
