import { createContext, useContext, useState, ReactNode } from "react";
import { api } from "../services/api";

type User = {
  id: number | string;
  name?: string;
  email: string;
  role?: string;
};

type AuthContextType = {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getSavedUser(): User | null {
  try {
    const token = localStorage.getItem("token");
    const rawUser = localStorage.getItem("user");

    if (!token || !rawUser) {
      return null;
    }

    const parsed = JSON.parse(rawUser);

    if (!parsed || typeof parsed !== "object" || !parsed.email) {
      return null;
    }

    return parsed as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getSavedUser());

  async function login(email: string, password: string) {
    const { data } = await api.post("/auth/login", {
      email,
      password,
    });

    if (!data.token || !data.user) {
      throw new Error("Invalid login response from server");
    }

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
