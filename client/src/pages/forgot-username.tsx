import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotUsername() {
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [foundUsername, setFoundUsername] = useState("");
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !dateOfBirth) {
      toast({
        title: "Missing Information",
        description: "Please enter both email and date of birth.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/forgot-username", { 
        email, 
        dateOfBirth 
      });
      const data = await response.json();
      
      if (data.username) {
        setFoundUsername(data.username);
        toast({
          title: "Username Found",
          description: "Your username is displayed below.",
        });
      }
    } catch (error: any) {
      toast({
        title: "Account Not Found",
        description: "No account found with that email and date of birth combination.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (foundUsername) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card border-border">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center">
              <Mail className="w-6 h-6 text-white" />
            </div>
            <CardTitle className="text-foreground">Username Found</CardTitle>
            <CardDescription>
              Your username for {email}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-emerald-900/20 border border-emerald-700 rounded-lg p-4 text-center">
              <p className="text-sm text-emerald-300 font-medium mb-2">Your Username:</p>
              <p className="text-foreground font-mono text-xl font-bold">{foundUsername}</p>
            </div>
            <p className="text-sm text-muted-foreground text-center">
              You can now log in using this username. If you also forgot your password, use the "Forgot Password" link.
            </p>
            <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
              Having trouble? Contact our support team at{" "}
              <a href="mailto:lifebud001@gmail.com" className="text-emerald-400 hover:text-emerald-300">
                lifebud001@gmail.com
              </a>
            </p>
            <Link href="/" className="block">
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Login
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground text-center">Forgot Username</CardTitle>
          <CardDescription className="text-center">
            Enter your email and date of birth to recover your username
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">Email Address</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@example.com"
                required
                className="bg-input border-border text-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth" className="text-foreground">Date of Birth</Label>
              <Input
                id="dateOfBirth"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                required
                className="bg-input border-border text-foreground"
              />
            </div>
            
            <Button
              type="submit"
              disabled={isLoading || !email || !dateOfBirth}
              className="w-full bg-emerald-600 hover:bg-emerald-700"
            >
              {isLoading ? "Searching..." : "Find My Username"}
            </Button>
            
            <div className="text-center space-y-2">
              <Link href="/" className="text-sm text-emerald-400 hover:text-emerald-300">
                Back to Login
              </Link>
              <div className="text-muted-foreground">•</div>
              <Link href="/forgot-password" className="text-sm text-emerald-400 hover:text-emerald-300">
                Forgot Password?
              </Link>
            </div>
            
            <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
              Having trouble with account recovery? Contact our support team at{" "}
              <a href="mailto:lifebud001@gmail.com" className="text-emerald-400 hover:text-emerald-300">
                lifebud001@gmail.com
              </a>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}