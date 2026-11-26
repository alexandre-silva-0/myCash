export interface User {
  id: string;
  name: string;
  email: string;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  /** Segundos até o access token expirar. */
  expiresIn: number;
}

export interface AuthResponse extends SessionTokens {
  user: User;
}
