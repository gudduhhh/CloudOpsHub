const TOKEN_KEY = "cloudopshub_access_token";
const USER_KEY = "cloudopshub_user";

export type LocalUser = {
  id: string;
  name: string;
  email: string;
  role: "operations_admin" | "operations_manager" | "field_employee" | "viewer";
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

export async function loginWithPassword(email: string, password: string) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to sign in");
  }

  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));

  return data as { token: string; user: LocalUser };
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): LocalUser | null {
  const value = localStorage.getItem(USER_KEY);
  return value ? (JSON.parse(value) as LocalUser) : null;
}

export function logoutLocal() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function getCurrentUser(): Promise<LocalUser | null> {
  const token = getAccessToken();

  if (!token) return null;

  const response = await fetch(`${API_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    logoutLocal();
    return null;
  }

  const data = await response.json();
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));

  return data.user as LocalUser;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(`${API_URL}/auth/password`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not change password");
  }
}
export async function requestPasswordReset(email: string) {
  const response = await fetch(`${API_URL}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not request password reset");
  }

  return data;
}

export async function resetPassword(
  email: string,
  otp: string,
  newPassword: string,
) {
  const response = await fetch(`${API_URL}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp, newPassword }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not reset password");
  }

  return data;
}
export type PasswordResetRequest = {
  id: string;
  email: string;
  otp_code: string;
  expires_at: string;
  created_at: string;
};

export async function getPasswordResetRequests(): Promise<PasswordResetRequest[]> {
  const token = getAccessToken();

  if (!token) throw new Error("Authentication required");

  const response = await fetch(`${API_URL}/auth/password-reset-requests`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not load reset requests");
  }

  return data.requests ?? [];
}