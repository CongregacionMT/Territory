export interface User {
  user: string;
  displayName?: string;
  phone?: string;
  password?: string;
  rol?: 'admin' | 'conductor';
  tokens?: string[];
}
