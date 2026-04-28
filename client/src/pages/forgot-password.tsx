import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { ArrowLeft, Mail, Lock, Key } from "lucide-react";

type Step = "email" | "recovery-id" | "new-password" | "success";

export default function ForgotPassword() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [recoveryId, setRecoveryId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [verifiedRecoveryId, setVerifiedRecoveryId] = useState("");
  const [username, setUsername] = useState("");
  const { toast } = useToast();

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({
        title: "Missing Email",
        description: "Please enter your email address.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/forgot-password", { email });
      const data = await response.json();
      
      setStep("recovery-id");
      toast({
        title: "Recovery ID Sent!",
        description: data.message,
      });
    } catch (error: any) {
      toast({
        title: "Account Not Found",
        description: "No account found with that email address.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecoveryIdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryId) {
      toast({
        title: "Missing Recovery ID",
        description: "Please enter the recovery ID from your email.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/verify-recovery-id", { recoveryId });
      const data = await response.json();
      
      setVerifiedRecoveryId(recoveryId);
      setUsername(data.username);
      setStep("new-password");
      toast({
        title: "Recovery ID Verified",
        description: "You can now set a new password.",
      });
    } catch (error: any) {
      toast({
        title: "Invalid Recovery ID",
        description: "The recovery ID you entered is not valid.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newPassword || !confirmPassword) {
      toast({
        title: "Missing Password",
        description: "Please enter and confirm your new password.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please ensure both password fields match.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters long.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest("POST", "/api/auth/reset-password", { 
        recoveryId: verifiedRecoveryId,
        newPassword 
      });
      const data = await response.json();
      
      setStep("success");
      toast({
        title: "Password Reset Complete",
        description: data.message,
      });
    } catch (error: any) {
      toast({
        title: "Reset Failed",
        description: "Failed to reset password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Success step
  if (step === "success") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card border-border">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center">
              <Lock className="w-6 h-6 text-white" />
            </div>
            <CardTitle className="text-foreground">Password Reset Complete</CardTitle>
            <CardDescription>
              Your password has been successfully updated
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-emerald-900/20 border border-emerald-700 rounded-lg p-4 text-center">
              <p className="text-emerald-300 font-medium mb-2">All Set!</p>
              <p className="text-sm text-muted-foreground">
                You can now log in with your new password using the username: <span className="font-mono text-foreground">{username}</span>
              </p>
            </div>
            <Link href="/" className="block">
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Login
              </Button>
            </Link>
            <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
              Having trouble? Contact our support team at{" "}
              <a href="mailto:lifebud001@gmail.com" className="text-emerald-400 hover:text-emerald-300">
                lifebud001@gmail.com
              </a>
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // New password step
  if (step === "new-password") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card border-border">
          <CardHeader>
            <CardTitle className="text-foreground text-center">Set New Password</CardTitle>
            <CardDescription className="text-center">
              Enter your new password for username: <span className="font-mono text-foreground">{username}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="newPassword" className="text-foreground">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter your new password"
                  required
                  minLength={6}
                  className="bg-input border-border text-foreground"
                  data-testid="input-new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-foreground">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm your new password"
                  required
                  minLength={6}
                  className="bg-input border-border text-foreground"
                  data-testid="input-confirm-password"
                />
              </div>
              
              <Button
                type="submit"
                disabled={isLoading || !newPassword || !confirmPassword}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                data-testid="button-reset-password"
              >
                {isLoading ? "Resetting Password..." : "Reset Password"}
              </Button>
              
              <div className="text-center">
                <button 
                  type="button"
                  onClick={() => setStep("recovery-id")}
                  className="text-sm text-emerald-400 hover:text-emerald-300"
                >
                  Back to Recovery ID
                </button>
              </div>
              
              <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
                Having trouble? Contact our support team at{" "}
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

  // Recovery ID step
  if (step === "recovery-id") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card border-border">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center">
              <Key className="w-6 h-6 text-white" />
            </div>
            <CardTitle className="text-foreground">Enter Recovery ID</CardTitle>
            <CardDescription>
              Check your email at {email} for the recovery ID
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRecoveryIdSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="recoveryId" className="text-foreground">Recovery ID</Label>
                <Input
                  id="recoveryId"
                  type="text"
                  value={recoveryId}
                  onChange={(e) => setRecoveryId(e.target.value.toUpperCase())}
                  placeholder="Enter recovery ID from email"
                  required
                  className="bg-input border-border text-foreground font-mono text-center"
                  data-testid="input-recovery-id"
                />
              </div>
              
              <Button
                type="submit"
                disabled={isLoading || !recoveryId}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                data-testid="button-verify-recovery-id"
              >
                {isLoading ? "Verifying..." : "Verify Recovery ID"}
              </Button>
              
              <div className="text-center space-y-2">
                <button 
                  type="button"
                  onClick={() => setStep("email")}
                  className="text-sm text-emerald-400 hover:text-emerald-300"
                >
                  Use Different Email
                </button>
                <div className="text-muted-foreground">•</div>
                <button 
                  type="button"
                  onClick={() => handleEmailSubmit({preventDefault: () => {}} as any)}
                  className="text-sm text-emerald-400 hover:text-emerald-300"
                  disabled={isLoading}
                >
                  Resend Recovery ID
                </button>
              </div>
              
              <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
                Check your spam folder if you don't see the email. Contact support at{" "}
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

  // Email step (default)
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-card border-border">
        <CardHeader>
          <CardTitle className="text-foreground text-center">Reset Password</CardTitle>
          <CardDescription className="text-center">
            Enter your email address to receive a recovery ID
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailSubmit} className="space-y-4">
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
                data-testid="input-email"
              />
            </div>
            
            <Button
              type="submit"
              disabled={isLoading || !email}
              className="w-full bg-emerald-600 hover:bg-emerald-700"
              data-testid="button-send-recovery-id"
            >
              {isLoading ? "Sending Recovery ID..." : "Send Recovery ID"}
            </Button>
            
            <div className="text-center space-y-2">
              <Link href="/" className="text-sm text-emerald-400 hover:text-emerald-300">
                Back to Login
              </Link>
              <div className="text-muted-foreground">•</div>
              <Link href="/forgot-username" className="text-sm text-emerald-400 hover:text-emerald-300">
                Forgot Username?
              </Link>
            </div>
            
            <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
              Having trouble with password reset? Contact our support team at{" "}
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