export type Role = "buyer" | "seller" | "admin";

export type User = {
  id: number;
  name: string;
  phone: string;
  whatsapp_phone: string;
  role: Role;
};

export type AuthPayload = {
  tokens: {
    access_token: string;
    refresh_token: string;
    token_type: string;
  };
  user: User;
};

export type PartRequest = {
  id: number;
  title: string;
  city: string;
  category: string;
  description: string;
  status: "active" | "closed";
  expires_at: string;
  selected_response_id: number | null;
  responses_count: number;
  images: { id: number; url: string }[];
};

export type RequestResponse = {
  id: number;
  request_id: number;
  shop_id: number;
  shop_name: string;
  shop_city: string;
  shop_rating: number;
  whatsapp_phone: string;
  price: number;
  comment: string;
  is_selected: boolean;
  created_at: string;
  images: { id: number; url: string }[];
};

export type NotificationItem = {
  id: number;
  text: string;
  is_read: boolean;
  created_at: string;
};
