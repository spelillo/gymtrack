import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronLeft, ChevronRight, Dumbbell, Trophy, Calendar, ArrowLeft, CheckCircle, Eye, EyeOff } from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import lifebudLogo from "@assets/LIFEBUD logo_1755544997425.png";

const slides = [
  {
    title: "Track Your Workouts",
    description: "Plan and track your fitness journey with personalized workout routines, real-time session monitoring, and comprehensive progress analytics.",
    icon: <Dumbbell className="w-16 h-16 text-cyan-400" />,
    features: ["Custom workout plans", "Real-time tracking", "Progress analytics"],
    gradient: "from-cyan-500/20 to-blue-500/20",
    accentColor: "cyan-400",
    glowColor: "rgba(6,182,212,0.8)"
  },
  {
    title: "Track Your Progress", 
    description: "Monitor your fitness improvements with detailed workout history, personal records tracking, and milestone achievements that keep you motivated.",
    icon: <Trophy className="w-16 h-16 text-green-400" />,
    features: ["Personal records", "Workout history", "Progress milestones"],
    gradient: "from-green-500/20 to-emerald-500/20",
    accentColor: "green-400",
    glowColor: "rgba(74,222,128,0.8)"
  },
  {
    title: "Start Your Journey",
    description: "Begin your fitness transformation with AI-powered workout recommendations, goal setting, and personalized training plans tailored to your needs.",
    icon: <Calendar className="w-16 h-16 text-yellow-400" />,
    features: ["AI workout generation", "Goal setting", "Personalized plans"],
    gradient: "from-yellow-500/20 to-amber-500/20",
    accentColor: "yellow-400",
    glowColor: "rgba(250,204,21,0.8)"
  }
];

export default function Landing() {
  const [, setLocation] = useLocation();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const { toast } = useToast();
  const { login, isAuthenticated, isSessionChecked } = useAuth();
  const [signupData, setSignupData] = useState({
    name: "",
    dateOfBirth: "",
    email: "",
    username: "",
    password: ""
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redirect authenticated users to app silently
  useEffect(() => {
    if (isSessionChecked && isAuthenticated) {
      setLocation('/app');
    }
  }, [isSessionChecked, isAuthenticated, setLocation]);


  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!acceptedTerms) {
      toast({
        title: "Terms Required",
        description: "Please accept the Terms and Conditions to continue.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSubmitting(true);
    
    try {
      // Create the account first
      const response = await apiRequest("POST", "/api/auth/register", {
        username: signupData.username,
        password: signupData.password,
        email: signupData.email,
        dateOfBirth: signupData.dateOfBirth
      });
      
      const userData = await response.json();
      
      // Login the user immediately after successful registration
      login(userData.user || userData);
      
      toast({
        title: "Welcome to LifeBud!",
        description: "Your account has been created successfully.",
      });
      
      // Close signup modal and go directly to the app
      setShowSignupModal(false);
      setLocation('/app');
      
    } catch (error) {
      toast({
        title: "Account Creation Failed",
        description: error instanceof Error ? error.message : "Failed to create account. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = () => {
    // Redirect to login page
    setLocation("/login");
  };

  // Simplified handlers for single plan - no complex checkout needed

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a1628] via-[#1a2742] to-[#0f1e3a] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-center py-8 px-4">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="absolute inset-0 bg-cyan-400/30 blur-lg rounded-full"></div>
            <img src={lifebudLogo} alt="LifeBud" className="w-12 h-12 relative" />
          </div>
          <h1 className="text-3xl font-bold text-white">LifeBud</h1>
        </div>
      </header>
      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-8">
        {/* Slide Container */}
        <div className="w-full max-w-2xl">
          <div 
            className="relative bg-gradient-to-br from-slate-900/80 to-slate-800/80 backdrop-blur-sm rounded-2xl min-h-[500px] overflow-hidden transition-all duration-500"
            style={{
              borderColor: currentSlide === 0 ? 'rgba(6,182,212,0.3)' : currentSlide === 1 ? 'rgba(74,222,128,0.3)' : 'rgba(250,204,21,0.3)',
              borderWidth: '1px',
              boxShadow: `0 0 30px ${slides[currentSlide].glowColor}`
            }}
          >
            {/* Animated Background Gradient */}
            <div className={`absolute inset-0 bg-gradient-to-br ${slides[currentSlide].gradient} opacity-50`}></div>
            
            <CardContent className="p-8 text-center relative z-10">
              <div className="flex items-center justify-between mb-6">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={prevSlide}
                  className="p-2 transition-colors"
                  style={{ color: currentSlide === 0 ? '#06b6d4' : currentSlide === 1 ? '#4ade80' : '#facc15' }}
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                
                <div className="flex space-x-2">
                  {slides.map((slide, index) => (
                    <div
                      key={index}
                      className="h-2 rounded-full transition-all"
                      style={{
                        width: index === currentSlide ? '32px' : '8px',
                        backgroundColor: index === currentSlide 
                          ? (index === 0 ? '#06b6d4' : index === 1 ? '#4ade80' : '#facc15')
                          : '#475569',
                        boxShadow: index === currentSlide ? `0 0 8px ${slide.glowColor}` : 'none'
                      }}
                    />
                  ))}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={nextSlide}
                  className="p-2 transition-colors"
                  style={{ color: currentSlide === 0 ? '#06b6d4' : currentSlide === 1 ? '#4ade80' : '#facc15' }}
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>

              <div className="space-y-6">
                <div className="flex justify-center">
                  <div className="relative">
                    <div 
                      className="absolute inset-0 blur-2xl rounded-full"
                      style={{ backgroundColor: currentSlide === 0 ? 'rgba(6,182,212,0.3)' : currentSlide === 1 ? 'rgba(74,222,128,0.3)' : 'rgba(250,204,21,0.3)' }}
                    ></div>
                    <div className="relative">
                      {slides[currentSlide].icon}
                    </div>
                  </div>
                </div>
                
                <div>
                  <h2 
                    className="text-3xl font-bold text-white mb-3"
                    style={{ 
                      textShadow: `0 0 10px ${slides[currentSlide].glowColor}`
                    }}
                  >
                    {slides[currentSlide].title}
                  </h2>
                  <p className="text-slate-300 text-lg leading-relaxed">
                    {slides[currentSlide].description}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 max-w-sm mx-auto">
                  {slides[currentSlide].features.map((feature, index) => (
                    <div 
                      key={index} 
                      className="flex items-center space-x-3 text-sm text-slate-300 bg-slate-800/50 rounded-lg p-3"
                      style={{ 
                        borderWidth: '1px',
                        borderColor: currentSlide === 0 ? 'rgba(6,182,212,0.2)' : currentSlide === 1 ? 'rgba(74,222,128,0.2)' : 'rgba(250,204,21,0.2)'
                      }}
                    >
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor: currentSlide === 0 ? '#06b6d4' : currentSlide === 1 ? '#4ade80' : '#facc15',
                          boxShadow: `0 0 8px ${slides[currentSlide].glowColor}`
                        }}
                      />
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </div>
        </div>

        {/* CTA Buttons */}
        <div className="w-full max-w-sm mt-8 space-y-4">
          <Button
            onClick={() => setShowPricingModal(true)}
            className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:from-cyan-600 hover:to-blue-600 h-12 text-lg font-semibold shadow-[0_0_20px_rgba(6,182,212,0.5)] hover:shadow-[0_0_30px_rgba(6,182,212,0.7)] transition-all"
          >
            Get Started
          </Button>
          
          <Button
            variant="outline"
            onClick={handleLogin}
            className="w-full h-12 text-lg border-cyan-400/50 text-cyan-400 hover:bg-cyan-400/10 hover:border-cyan-400"
          >
            Login
          </Button>
        </div>

        {/* Footer */}
        <footer className="mt-16 text-center text-sm text-muted-foreground">
          <div className="space-y-2">
            <p className="font-medium text-foreground">LifeBud Fitness</p>
            <p className="text-xs">A product of Sean Pelillo Enterprises</p>
            <p className="text-xs">© {new Date().getFullYear()} Sean Pelillo Enterprises. All rights reserved.</p>
          </div>
        </footer>
      </main>
      {/* Signup Modal */}
      <Dialog open={showSignupModal} onOpenChange={setShowSignupModal}>
        <DialogContent className="sm:max-w-lg max-w-[95vw] mx-2 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Your LifeBud Account</DialogTitle>
          </DialogHeader>
          

          <form onSubmit={handleSignupSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium text-foreground">Full Name</label>
              <Input
                id="name"
                type="text"
                value={signupData.name}
                onChange={(e) => setSignupData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter your full name"
                required
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="dob" className="text-sm font-medium text-foreground">Date of Birth</label>
              <Input
                id="dob"
                type="date"
                value={signupData.dateOfBirth}
                onChange={(e) => setSignupData(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                required
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground">Email</label>
              <Input
                id="email"
                type="email"
                value={signupData.email}
                onChange={(e) => setSignupData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Enter your email"
                required
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="username" className="text-sm font-medium text-foreground">Username</label>
              <Input
                id="username"
                type="text"
                value={signupData.username}
                onChange={(e) => setSignupData(prev => ({ ...prev, username: e.target.value }))}
                placeholder="Choose a username"
                required
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium text-foreground">Password</label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={signupData.password}
                  onChange={(e) => setSignupData(prev => ({ ...prev, password: e.target.value }))}
                  placeholder="Create a password"
                  className="pr-10"
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            

            
            {/* Terms and Conditions Checkbox */}
            <div className="flex items-start space-x-2 pt-2">
              <Checkbox
                id="terms"
                checked={acceptedTerms}
                onCheckedChange={(checked) => setAcceptedTerms(checked === true)}
                className="mt-1"
                required
              />
              <label htmlFor="terms" className="text-sm text-foreground leading-tight">
                I accept the{" "}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  Terms and Conditions
                </button>
              </label>
            </div>
            
            {/* Additional Links */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2 text-xs text-muted-foreground">
              <a
                href="https://lifebud001.github.io/privacy/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline"
                data-testid="link-privacy-policy"
              >
                Privacy Policy
              </a>
              <span>•</span>
              <a
                href="https://lifebud001.github.io/support/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline"
                data-testid="link-support"
              >
                Support & Help
              </a>
            </div>
            
            <DialogFooter className="flex-row space-x-2 justify-end pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSignupModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-green-500 hover:bg-green-600 text-white"
                disabled={!acceptedTerms || isSubmitting}
              >
                {isSubmitting ? 'Creating Account...' : 'Create Account'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Simplified Pricing Modal */}
      <Dialog open={showPricingModal} onOpenChange={setShowPricingModal}>
        <DialogContent className="sm:max-w-md max-w-[95vw] mx-2">
          <DialogHeader>
            <DialogTitle>LifeBud Account Setup</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 sm:space-y-6">
            {/* Single Subscription Plan */}
            <div className="border border-secondary rounded-lg p-4 space-y-3 bg-secondary/5">
              <div className="flex items-center space-x-2">
<span className="bg-secondary text-secondary-foreground px-2 py-1 rounded-full font-medium text-center pl-[20px] pr-[20px] text-[18px]">All Features Included</span>
              </div>

              
              
              <div className="space-y-3 text-sm text-muted-foreground">
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0" />
                  <span>Unlimited workout planning and tracking</span>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0" />
                  <span>AI-powered workout generation</span>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0" />
                  <span>GPS tracking for cardio activities</span>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 rounded-full bg-green-500 mt-2 flex-shrink-0" />
                  <span>Personal records and goal tracking</span>
                </div>
              </div>
            </div>
          </div>
          
          <DialogFooter className="flex-row space-x-2 justify-center pt-4">
            <Button
              variant="outline"
              onClick={() => setShowPricingModal(false)}
            >
              Close
            </Button>
            <Button
              onClick={() => {
                setShowPricingModal(false);
                setShowSignupModal(true);
              }}
              className="bg-green-500 hover:bg-green-600 text-white"
            >
              Sign Up
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Terms and Conditions Modal */}
      <Dialog open={showTermsModal} onOpenChange={setShowTermsModal}>
        <DialogContent className="sm:max-w-3xl max-w-[95vw] mx-2 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>LifeBud Terms and Conditions</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-foreground">
            <div>
              <p className="text-xs text-muted-foreground mb-4">Effective Date: October 14, 2025</p>
              
              <div className="mb-6 p-3 bg-muted/30 rounded-lg border border-border">
                <p className="text-sm font-medium text-foreground">LifeBud Fitness</p>
                <p className="text-xs text-muted-foreground mt-1">A product of Sean Pelillo Enterprises</p>
                <p className="text-xs text-muted-foreground mt-1">© {new Date().getFullYear()} Sean Pelillo Enterprises. All rights reserved.</p>
              </div>
              
              <h3 className="font-semibold text-base mb-2">1. Acceptance of Terms</h3>
              <p className="mb-4">
                By accessing and using LifeBud Fitness ("the Service"), a product of Sean Pelillo Enterprises, you accept and agree to be bound by the terms 
                and provision of this agreement. If you do not agree to abide by the above, please do not use this service.
              </p>

              <h3 className="font-semibold text-base mb-2">2. Service Description</h3>
              <p className="mb-4">
                LifeBud Fitness is a comprehensive fitness tracking application operated by Sean Pelillo Enterprises that provides workout planning, session tracking, 
                personal records management, and optional AI-powered features including workout generation and GPS tracking for cardio activities.
              </p>

              <h3 className="font-semibold text-base mb-2">3. Service Access</h3>
              <p className="mb-4">
                LifeBud provides access to all features including unlimited workout tracking, AI-powered workout generation, 
                GPS cardio tracking, personal records, and social features.
              </p>

              <h3 className="font-semibold text-base mb-2">4. Account Management</h3>
              <p className="mb-4">
                You may manage your account settings and cancel your account at any time through your profile settings. 
                Account data will be retained according to our data retention policy.
              </p>

              <h3 className="font-semibold text-base mb-2">5. User Data and Privacy</h3>
              <p className="mb-4">
                We collect and store workout data, personal fitness information, and account details necessary 
                for service functionality. We do not sell personal data to third parties. GPS data is used 
                solely for workout tracking and route visualization.
              </p>

              <h3 className="font-semibold text-base mb-2">6. Acceptable Use</h3>
              <p className="mb-4">
                You agree to use LifeBud for personal fitness tracking purposes only. You will not share 
                inappropriate content, attempt to reverse engineer the service, or use the service for 
                any illegal activities.
              </p>

              <h3 className="font-semibold text-base mb-2">7. Health and Safety Disclaimer</h3>
              <p className="mb-4">
                LifeBud provides fitness tracking tools and AI-generated workout suggestions for informational 
                purposes only. Always consult with healthcare professionals before beginning any exercise program. 
                LifeBud is not responsible for injuries that may occur from following workout recommendations.
              </p>

              <h3 className="font-semibold text-base mb-2">8. Service Availability</h3>
              <p className="mb-4">
                While we strive for 99.9% uptime, LifeBud may occasionally be unavailable for maintenance, 
                updates, or due to factors beyond our control. We are not liable for temporary service interruptions.
              </p>

              <h3 className="font-semibold text-base mb-2">9. Changes to Terms</h3>
              <p className="mb-4">
                We reserve the right to modify these terms at any time. Users will be notified of significant 
                changes via email or in-app notification. Continued use after changes constitutes acceptance.
              </p>

              <h3 className="font-semibold text-base mb-2">10. Contact Information</h3>
              <p className="mb-4">For questions about these terms or the service, contact us at lifebud001@gmail.com</p>
            </div>
          </div>
          <DialogFooter>
            <Button 
              onClick={() => setShowTermsModal(false)}
              className="w-full"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}