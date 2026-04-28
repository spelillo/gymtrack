import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import BottomNav from "@/components/bottom-nav";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/contexts/theme-context";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useState } from "react";
import { LogOut, User, Trophy, Calendar, Dumbbell, Settings, Moon, Sun, MessageSquare, Send, AlertCircle, CheckCircle, Gift, Copy, Check, Eye, EyeOff, Camera, Trash2, FileText, Download } from "lucide-react";
import BiometricsPanel from "@/components/biometrics-panel";
import { ObjectUploader } from "@/components/ObjectUploader";
import type { Exercise } from "@shared/schema";
import type { UploadResult } from "@uppy/core";
import { getStoredProfileImageUrl, withApiBase } from "@/lib/runtime-config";

export default function Profile() {
  const { user, logout, isAuthenticated, isSessionChecked } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [isFeedbackDialogOpen, setIsFeedbackDialogOpen] = useState(false);
  const [isDeleteAccountDialogOpen, setIsDeleteAccountDialogOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [userPassword, setUserPassword] = useState("••••••••");
  const [isLoadingPassword, setIsLoadingPassword] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [isUploadingProfilePicture, setIsUploadingProfilePicture] = useState(false);
  const [isPdfDialogOpen, setIsPdfDialogOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  // ALL HOOKS MUST BE DECLARED BEFORE ANY CONDITIONAL RETURNS
  const queryClient = useQueryClient();
  
  // Fetch user's custom exercises
  const { data: customExercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises/user", user?.id],
    enabled: !!user?.id,
  });

  const { data: userData } = useQuery({
    queryKey: ["/api/users", user?.id],
    queryFn: async () => {
      console.log('Fetching user data for userId:', user?.id);
      const response = await fetch(`/api/users/${user?.id}`);
      console.log('User API response status:', response.status);
      if (!response.ok) {
        throw new Error('Failed to fetch user data');
      }
      const data = await response.json();
      console.log('User API response data:', data);
      return data;
    },
    enabled: !!user?.id,
  });

  const submitFeedbackMutation = useMutation({
    mutationFn: async ({ feedback }: { feedback: string }) => {
      return apiRequest('POST', '/api/feedback', {
        userId: user?.id,
        feedback
      });
    },
    onSuccess: () => {
      toast({
        title: "Feedback Submitted",
        description: "Thank you for your feedback!"
      });
      setFeedbackText("");
      setIsFeedbackDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit feedback",
        variant: "destructive"
      });
    }
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async ({ userId }: { userId: string }) => {
      const response = await apiRequest('DELETE', `/api/users/${userId}`);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
      });
      // Log out the user and redirect to home
      logout();
      setLocation('/');
    },
    onError: (error: any) => {
      toast({
        title: "Error Deleting Account",
        description: error.message || "Failed to delete account. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Profile picture upload functionality
  const handleGetUploadParameters = async () => {
    const response = await apiRequest('POST', '/api/objects/upload', {});
    const data = await response.json();
    return {
      method: 'PUT' as const,
      url: withApiBase(data.uploadURL),
    };
  };

  const handleProfilePictureComplete = async (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0) {
      setIsUploadingProfilePicture(true);
      const uploadedFile = result.successful[0];
      const profileImageURL = uploadedFile.uploadURL;
      
      try {
        await apiRequest('PUT', '/api/users/profile-image', {
          userId: user?.id,
          profileImageURL
        });
        
        // Refresh user data to show new profile picture
        queryClient.invalidateQueries({ queryKey: ['/api/users', user?.id] });
        queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        
        toast({
          title: "Profile picture updated!",
          description: "Your new profile picture has been saved.",
        });
      } catch (error: any) {
        toast({
          title: "Failed to update profile picture",
          description: error.message || "Please try again later.",
          variant: "destructive",
        });
      } finally {
        setIsUploadingProfilePicture(false);
      }
    }
  };

  // NOW we can do conditional rendering after all hooks are declared
  // Show loading while checking session
  if (!isSessionChecked) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }
  
  if (!user?.id) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <div className="bg-muted/50 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-semibold mb-2">Please Log In</h2>
          <p className="text-muted-foreground mb-4">You need to be logged in to view your profile.</p>
          <Button onClick={() => setLocation('/login')} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  // Function to fetch user password
  const fetchUserPassword = async () => {
    if (!user?.id) {
      toast({
        title: "Error",
        description: "User not logged in",
        variant: "destructive"
      });
      return;
    }

    setIsLoadingPassword(true);
    try {
      const response = await fetch('/api/auth/get-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id
        })
      });

      if (response.ok) {
        const data = await response.json();
        setUserPassword(data.password || 'Password not available');
      } else {
        const error = await response.json();
        setUserPassword('Password not recoverable');
        toast({
          title: "Password Unavailable",
          description: error.message || "Could not retrieve password",
          variant: "destructive"
        });
      }
    } catch (error) {
      setUserPassword('Password not recoverable');
      toast({
        title: "Error",
        description: "Failed to retrieve password",
        variant: "destructive"
      });
    } finally {
      setIsLoadingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  // Remove referral code functionality

  const handleSubmitFeedback = async () => {
    if (!feedbackText.trim()) {
      toast({
        title: "Please enter your feedback",
        description: "We'd love to hear your thoughts!",
        variant: "destructive",
      });
      return;
    }

    setIsSubmittingFeedback(true);
    
    try {
      const response = await apiRequest('POST', '/api/feedback', {
        userId: user.id,
        feedback: feedbackText
      });
      const data = await response.json();
      
      toast({
        title: "Feedback submitted!",
        description: data.message || "Thank you for helping us improve LifeBud. We'll review your feedback soon.",
      });
      
      setFeedbackText("");
      setIsFeedbackDialogOpen(false);
    } catch (error: any) {
      toast({
        title: "Failed to submit feedback",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleGenerateProgressReport = async () => {
    if (!user?.id) {
      toast({
        title: "Error",
        description: "User not found. Please log in again.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingPdf(true);

    try {
      const response = await fetch(`/api/workout-progress-report/${user.id}`);
      
      if (!response.ok) {
        throw new Error("Failed to generate progress report");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      
      setPdfUrl(url);
      setIsPdfDialogOpen(true);

      toast({
        title: "Progress Report Generated!",
        description: "Your workout progress chart is ready to view.",
      });
    } catch (error: any) {
      toast({
        title: "Failed to generate report",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!pdfUrl) return;

    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = `Workout_Progress_Report_${Date.now()}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Download started",
      description: "Your progress report is being downloaded.",
    });
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card px-4 py-6 card-shadow">
        <h1 className="text-2xl font-bold text-foreground text-center">Profile</h1>
      </header>

      <main className="px-4 py-6">
        {/* Profile Overview */}
        <section className="mb-8">
          <Card className="bg-card card-shadow">
            <CardContent className="p-6 text-center">
              <div className="relative mx-auto mb-4">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-primary flex items-center justify-center">
                  {userData?.profileImage ? (
                    <img 
                      src={getStoredProfileImageUrl(userData.profileImage)}
                      alt={`${user.username}'s profile`}
                      className="w-full h-full object-cover"
                      data-testid="img-profile-picture"
                    />
                  ) : (
                    <User className="w-10 h-10 text-primary-foreground" data-testid="icon-default-profile" />
                  )}
                </div>
                <div className="absolute -bottom-1 -right-1">
                  <ObjectUploader
                    maxNumberOfFiles={1}
                    maxFileSize={5242880} // 5MB
                    onGetUploadParameters={handleGetUploadParameters}
                    onComplete={handleProfilePictureComplete}
                    buttonClassName="w-8 h-8 rounded-full p-0 bg-secondary hover:bg-secondary/80"
                  >
                    <Camera className="w-4 h-4" />
                  </ObjectUploader>
                </div>
              </div>
              <h2 className="text-xl font-bold text-foreground mb-2">{user.username}</h2>
              {isUploadingProfilePicture && (
                <p className="text-sm text-muted-foreground">Updating profile picture...</p>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Profile Tabs */}
        <section className="mb-8">
          <Tabs defaultValue="account" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="account">Account</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>
            
            <TabsContent value="account" className="space-y-4 mt-6">
              <h3 className="text-lg font-bold">Account Information</h3>
              <div className="space-y-4">


                

                {/* Biometrics Panel */}
                <div className="mt-6">
                  <BiometricsPanel userId={user.id} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="settings" className="space-y-4 mt-6">
              <h3 className="text-lg font-bold">App Settings</h3>
              <div className="space-y-4">
                <Card className="bg-card card-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {theme === "light" ? (
                          <Sun className="w-5 h-5 text-muted-foreground" />
                        ) : (
                          <Moon className="w-5 h-5 text-muted-foreground" />
                        )}
                        <div>
                          <Label htmlFor="theme-toggle" className="font-medium text-foreground">
                            Dark Mode
                          </Label>
                          <div className="text-sm text-muted-foreground">
                            {theme === "dark" ? "Dark theme enabled" : "Light theme enabled"}
                          </div>
                        </div>
                      </div>
                      <Switch
                        id="theme-toggle"
                        checked={theme === "dark"}
                        onCheckedChange={toggleTheme}
                      />
                    </div>
                  </CardContent>
                </Card>

                

                

                <Card className="bg-card card-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <Settings className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <div className="font-medium text-foreground">App Version</div>
                        <div className="text-sm text-muted-foreground">LifeBud v1.0.0</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Feedback Section */}
                <Dialog open={isFeedbackDialogOpen} onOpenChange={setIsFeedbackDialogOpen}>
                  <DialogTrigger asChild>
                    <Card className="bg-card card-shadow cursor-pointer hover:bg-accent/50 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <MessageSquare className="w-5 h-5 text-muted-foreground" />
                            <div>
                              <div className="font-medium text-foreground">Contact Us</div>
                              <div className="text-sm text-muted-foreground">Questions, support, or feedback</div>
                            </div>
                          </div>
                          <Send className="w-4 h-4 text-muted-foreground" />
                        </div>
                      </CardContent>
                    </Card>
                  </DialogTrigger>
                  <DialogContent className="bg-card border-border">
                    <DialogHeader>
                      <DialogTitle className="text-foreground flex items-center">
                        <MessageSquare className="w-5 h-5 mr-2" />
                        Contact Us
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground mb-4">
                          For any questions, support needs, or product feedback:
                        </p>
                        <div className="bg-emerald-900/20 border border-emerald-700 rounded-lg p-4">
                          <p className="text-emerald-300 font-medium mb-2">Email us at:</p>
                          <p className="text-white font-mono text-lg">lifebud001@gmail.com</p>
                        </div>
                        <p className="text-sm text-muted-foreground mt-4">
                          We'll get back to you ASAP!
                        </p>
                      </div>
                      <div className="flex justify-center pt-2">
                        <Button
                          variant="outline"
                          onClick={() => setIsFeedbackDialogOpen(false)}
                          className="w-full"
                        >
                          Close
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </TabsContent>
            
            
          </Tabs>
        </section>

        {/* App Info */}
        <section className="mb-8">
          <h3 className="text-lg font-bold mb-4">About LifeBud</h3>
          <Card className="bg-card card-shadow">
            <CardContent className="p-4">
              <div className="text-center text-muted-foreground">
                <div className="mb-2">Version 1.0.0</div>
                <div className="text-sm mb-4">
                  Your personal fitness companion with AI-powered workout generation, 
                  comprehensive exercise tracking, and social progress sharing.
                </div>
                <div className="text-sm mb-4 border-t pt-3">
                  <p className="font-medium text-foreground">LifeBud Fitness</p>
                  <p className="text-xs mt-1">A product of Sean Pelillo Enterprises</p>
                  <p className="text-xs mt-1">© {new Date().getFullYear()} Sean Pelillo Enterprises. All rights reserved.</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs border-t pt-3">
                  <a
                    href="https://lifebud001.github.io/privacy/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                    data-testid="link-privacy-policy-settings"
                  >
                    Privacy Policy
                  </a>
                  <span>•</span>
                  <a
                    href="https://lifebud001.github.io/support/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                    data-testid="link-support-settings"
                  >
                    Support & Help
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Actions */}
        <section>
          <div className="space-y-4">
            <Button 
              onClick={handleGenerateProgressReport}
              variant="outline"
              className="w-full bg-card text-foreground border-border hover:bg-muted"
              data-testid="button-generate-progress-report"
            >
              <FileText className="w-4 h-4 mr-2" />
              Workout Progress Chart
            </Button>
            
            <Button 
              onClick={handleLogout}
              variant="outline"
              className="w-full bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>

            <Button 
              onClick={() => setIsDeleteAccountDialogOpen(true)}
              variant="outline"
              className="w-full bg-red-600 text-white border-red-600 hover:bg-red-700 hover:border-red-700"
              data-testid="button-delete-account"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete Account
            </Button>
          </div>
        </section>
      </main>
      
      <BottomNav currentPage="profile" />
      
      {/* Delete Account Confirmation Dialog */}
      <Dialog open={isDeleteAccountDialogOpen} onOpenChange={setIsDeleteAccountDialogOpen}>
        <DialogContent className="bg-card border-border max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center text-lg">
              <Trash2 className="w-5 h-5 mr-2 text-red-500" />
              Delete Your Account
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              This action cannot be undone. This will permanently delete your account and all associated data.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-900/20 border border-red-700 rounded-lg p-3">
              <p className="text-sm text-red-300 font-medium mb-2">
                Warning: This will permanently delete:
              </p>
              <ul className="text-sm text-red-300 space-y-1 ml-4">
                <li>• Your profile and account information</li>
                <li>• All workout history and sessions</li>
                <li>• Personal records and achievements</li>
                <li>• Social posts and connections</li>
                <li>• Custom exercises and workout plans</li>
              </ul>
            </div>
            <div className="text-center text-muted-foreground text-sm">
              Are you absolutely sure you want to delete your account?
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setIsDeleteAccountDialogOpen(false)}
                className="w-full"
                data-testid="button-cancel-delete"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  deleteAccountMutation.mutate({ userId: user.id });
                  setIsDeleteAccountDialogOpen(false);
                }}
                disabled={deleteAccountMutation.isPending}
                className="w-full bg-red-600 hover:bg-red-700 text-white"
                data-testid="button-confirm-delete"
              >
                {deleteAccountMutation.isPending ? 'Deleting...' : 'Yes, Delete My Account'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF Download Dialog */}
      <Dialog open={isPdfDialogOpen} onOpenChange={setIsPdfDialogOpen}>
        <DialogContent className="bg-card border-border max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-foreground flex items-center text-lg">
              <FileText className="w-5 h-5 mr-2 text-primary" />
              Workout Progress Chart
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Your personalized workout progress report with performance metrics and AI insights
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            {isGeneratingPdf ? (
              <div className="text-center space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                <p className="text-muted-foreground">Generating your progress report...</p>
              </div>
            ) : pdfUrl ? (
              <Button
                onClick={handleDownloadPdf}
                size="lg"
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                data-testid="button-download-pdf"
              >
                <Download className="w-5 h-5 mr-2" />
                Download PDF
              </Button>
            ) : (
              <p className="text-muted-foreground">No report available</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
