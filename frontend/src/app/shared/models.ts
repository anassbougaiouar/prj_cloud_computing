export interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  token_type: string;
}

export interface JwtPayload {
  sub?: string;
  preferred_username?: string;
  exp?: number;
  realm_access?: {
    roles?: string[];
  };
}

export interface Product {
  id: number;
  name: string;
  price: number;
  category: string;
}

export interface ProductInput {
  name: string;
  price: number;
  category: string;
}

export interface Stock {
  productId: number;
  quantity: number;
}

export interface StockInput {
  quantity: number;
}

export interface Order {
  id: number;
  customer: string;
  productId: number;
  quantity: number;
  createdAt: string;
}

export interface OrderInput {
  customer: string;
  productId: number;
  quantity: number;
}
