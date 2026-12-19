export type SessionUser = {
  id: number;
  email: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  phone: string;
  email_verified: boolean;
  mfa_enabled: boolean;
  timezone: string;
  customer_number: string;
  kyc_status: string;
  pin_set: boolean;
  profile_image: string;
  site_terms_accepted: boolean;
  site_terms_version: string;
};

export type ApiError = {
  detail?: string;
  errors?: Record<string, string[] | string>;
};

export type SiteAsset = { url: string; alt: string };
