import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Eye, EyeOff, ArrowLeft } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { login, logout, user, isAuthenticated, isSessionChecked } = useAuth();

  // Redirect authenticated users to app silently
  useEffect(() => {
    if (isSessionChecked && isAuthenticated) {
      setLocation('/app');
    }
  }, [isSessionChecked, isAuthenticated, setLocation]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/register";
      const payload = isLogin ? { username, password } : { username, email, password };
      const response = await apiRequest("POST", endpoint, payload);
      const data = await response.json();

      if (isLogin) {
        // Store user data and trigger authentication update for login
        login(data);

        toast({
          title: "Welcome back!",
          description: `Successfully logged in as ${username}`,
        });

        // Redirect to home page after successful login
        setLocation("/app");
      } else {
        login(data.user || data);

        toast({
          title: "Account created!",
          description: "Your account has been created and is ready to use.",
        });

        setTimeout(() => {
          setLocation("/app");
        }, 1500);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : `${isLogin ? "Login" : "Registration"} failed`,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a1628] via-[#1a2742] to-[#0f1e3a] flex flex-col">
      {/* Header with Logo */}
      <header className="flex items-center justify-between py-8 px-4">
        <Button
          variant="ghost"
          onClick={() => setLocation("/")}
          className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-400/10 pl-[0px] pr-[0px] font-thin"
          data-testid="button-back-home"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Button>
        <div className="flex items-center space-x-3">
          <h1 className="text-2xl font-bold text-white">LifeBud</h1>
        </div>
        <div className="w-32"></div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 pb-8">
        <div 
          className="w-full max-w-md relative bg-gradient-to-br from-slate-900/80 to-slate-800/80 backdrop-blur-sm rounded-2xl p-8 animate-in fade-in-0 slide-in-from-bottom-4 duration-700"
          style={{
            borderColor: 'rgba(6,182,212,0.3)',
            borderWidth: '1px',
            boxShadow: '0 0 30px rgba(6,182,212,0.4)'
          }}
        >
          {/* Animated Background Gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 opacity-50 rounded-2xl"></div>
          
          <div className="relative z-10">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-white mb-2" style={{ textShadow: '0 0 10px rgba(6,182,212,0.8)' }}>
                {isLogin ? "Welcome Back" : "Create Account"}
              </h2>
              <p className="text-slate-300">
                {isLogin ? "Sign in to your LifeBud account" : "Create your LifeBud account to get started"}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-slate-200 font-medium">Username</Label>
                <Input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="bg-slate-800/50 border-slate-600/50 text-white placeholder:text-slate-400 focus:border-cyan-400 focus:ring-cyan-400/50 backdrop-blur-sm transition-all"
                  placeholder="Enter your username"
                  data-testid="input-username"
                />
              </div>
              
              {!isLogin && (
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-slate-200 font-medium">Email (for password recovery)</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-800/50 border-slate-600/50 text-white placeholder:text-slate-400 focus:border-cyan-400 focus:ring-cyan-400/50 backdrop-blur-sm transition-all"
                    placeholder="your.email@example.com"
                    data-testid="input-email"
                  />
                </div>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-200 font-medium">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="bg-slate-800/50 border-slate-600/50 text-white placeholder:text-slate-400 focus:border-cyan-400 focus:ring-cyan-400/50 backdrop-blur-sm pr-10 transition-all"
                    placeholder="Enter your password"
                    data-testid="input-password"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                    data-testid="button-toggle-password"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-slate-400" />
                    )}
                  </Button>
                </div>
              </div>
              
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:from-cyan-600 hover:to-blue-600 h-12 text-lg font-semibold shadow-[0_0_20px_rgba(6,182,212,0.5)] hover:shadow-[0_0_30px_rgba(6,182,212,0.7)] transition-all"
                disabled={isLoading}
                data-testid="button-submit"
              >
                {isLoading ? "Please wait..." : (isLogin ? "Sign In" : "Create Account")}
              </Button>
            </form>

            <div className="mt-6 space-y-3">
              {isLogin && (
                <div className="flex justify-center space-x-4 text-sm">
                  <Link href="/forgot-username" className="text-cyan-400 hover:text-cyan-300 transition-colors">
                    Forgot Username?
                  </Link>
                  <span className="text-slate-500">•</span>
                  <Link href="/forgot-password" className="text-cyan-400 hover:text-cyan-300 transition-colors">
                    Forgot Password?
                  </Link>
                </div>
              )}
              
              <div className="text-center">
                <Button
                  variant="link"
                  onClick={() => isLogin ? setLocation("/") : setIsLogin(true)}
                  className="text-slate-300 hover:text-white"
                  data-testid="button-switch-mode"
                >
                  {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-sm text-slate-400">
        <div className="space-y-1">
          <p className="font-medium text-slate-300">LifeBud Fitness</p>
          <p className="text-xs">A product of Sean Pelillo Enterprises</p>
          <p className="text-xs">© {new Date().getFullYear()} Sean Pelillo Enterprises. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
