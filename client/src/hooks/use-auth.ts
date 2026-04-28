import { useState, useEffect } from "react";
import { withApiBase } from "@/lib/runtime-config";

interface User {
  id: string;
  username: string;
  streak: number;
  subscriptionStatus?: string;
  planType?: string;
  email?: string;
  createdAt?: string;
  trialEndsAt?: string;
  referralCode?: string;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isSessionChecked, setIsSessionChecked] = useState(false);

  useEffect(() => {
    // Silently check for existing server session first
    const checkSession = async () => {
      try {
        const response = await fetch(withApiBase('/api/auth/session'), {
          credentials: 'include'
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.authenticated && data.user) {
            setUser(data.user);
            setIsAuthenticated(true);
            localStorage.setItem("currentUser", JSON.stringify(data.user));
            setIsSessionChecked(true);
            return;
          }
        }
      } catch (error) {
        // Session check failed silently, fall back to localStorage
      }

      // Fall back to localStorage if server session not found
      const storedUser = localStorage.getItem("currentUser");
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          setUser(userData);
          setIsAuthenticated(true);
        } catch (error) {
          localStorage.removeItem("currentUser");
        }
      }
      setIsSessionChecked(true);
    };

    checkSession();
  }, []);

  const login = (userData: User) => {
    setUser(userData);
    setIsAuthenticated(true);
    localStorage.setItem("currentUser", JSON.stringify(userData));
  };

  const logout = async () => {
    try {
      await fetch(withApiBase('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      // Continue with local logout even if server logout fails
    }
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem("currentUser");
  };

  return {
    user,
    isAuthenticated,
    isSessionChecked,
    login,
    logout,
  };
}
