import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Users, MessageCircle, Heart, Share2, Plus, Settings, Globe, Search, Image, Dumbbell, Calendar, ChevronDown, ChevronUp, Check, X, Hash, Gift, Copy, Mail, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import BottomNav from "@/components/bottom-nav";
import InterestsSelector from "@/components/interests-selector";
import type { Post, User, WorkoutSession } from "@shared/schema";
import { AVAILABLE_INTERESTS } from "@shared/schema";

export default function Social() {
  const [activeTab, setActiveTab] = useState<'friends' | 'global'>('friends');
  const [referralCode, setReferralCode] = useState<string>('LIFT2025');
  const [isReferralDialogOpen, setIsReferralDialogOpen] = useState(false);
  const [isInterestsExpanded, setIsInterestsExpanded] = useState(false);
  const [tempInterests, setTempInterests] = useState<string[]>([]);
  const [isPostDialogOpen, setIsPostDialogOpen] = useState(false);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTags, setNewPostTags] = useState<string[]>([]);
  const [isTagsDropdownOpen, setIsTagsDropdownOpen] = useState(false);
  const [newPostPrivacy, setNewPostPrivacy] = useState<'global' | 'friends'>('global');
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutSession | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [isLocationDialogOpen, setIsLocationDialogOpen] = useState(false);
  const [locationSearchQuery, setLocationSearchQuery] = useState('');
  const { toast } = useToast();

  // Require authenticated user - no fallbacks
  const { user } = useAuth();
  
  if (!user?.id) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <div className="bg-muted/50 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-semibold mb-2">Please Log In</h2>
          <p className="text-muted-foreground mb-4">You need to be logged in to view social features.</p>
          <Button onClick={() => setLocation('/login')} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  const currentUserId = user.id;

  // Fetch user data to get interests
  const { data: userData } = useQuery<User>({
    queryKey: ["/api/users", currentUserId],
  });

  // Fetch user's workout sessions for posting old workouts
  const { data: workoutSessions = [] } = useQuery<WorkoutSession[]>({
    queryKey: ["/api/workout-sessions", currentUserId],
  });

  // Fetch friends feed
  const { data: friendsPosts = [] } = useQuery<Post[]>({
    queryKey: ["/api/posts/friends", currentUserId],
    enabled: activeTab === 'friends',
  });

  // Fetch global feed based on user's interests
  const { data: globalPosts = [] } = useQuery<Post[]>({
    queryKey: ["/api/posts/global", currentUserId],
    enabled: activeTab === 'global',
  });

  // Create post mutation
  const createPostMutation = useMutation({
    mutationFn: (postData: any) => apiRequest("POST", "/api/posts", postData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
      setIsPostDialogOpen(false);
      clearPostForm();
      toast({ title: "Post shared successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to share post", variant: "destructive" });
    }
  });

  // Update interests mutation
  const updateInterestsMutation = useMutation({
    mutationFn: (data: { interests: string[], postPrivacy?: string }) => 
      apiRequest("PATCH", `/api/users/${currentUserId}/interests`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", currentUserId] });
      setIsInterestsExpanded(false);
      toast({ title: "Interests updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update interests", variant: "destructive" });
    }
  });

  

  const handleCreatePost = () => {
    if (!newPostContent.trim() && !selectedWorkout) {
      toast({ title: "Please add some content or select a workout to share", variant: "destructive" });
      return;
    }

    if (newPostTags.length === 0) {
      toast({ title: "Please select at least one tag for your post", variant: "destructive" });
      return;
    }

    let postContent = newPostContent;
    let postTags = [...newPostTags];

    if (selectedWorkout) {
      const duration = (selectedWorkout as any).duration || 'Unknown';
      postContent = `${postContent}\n\n🏋️ Workout: ${selectedWorkout.name}\n⏱️ Duration: ${duration} minutes\n💪 Exercises: ${selectedWorkout.exercises?.length || 0}`;
      
      // Add workout type as a tag
      const workoutType = (selectedWorkout as any).type;
      if (workoutType) {
        const workoutTypeTag = workoutType.charAt(0).toUpperCase() + workoutType.slice(1);
        if (!postTags.includes(workoutTypeTag)) {
          postTags.push(workoutTypeTag);
        }
      }
    }

    createPostMutation.mutate({
      userId: currentUserId,
      content: postContent.trim(),
      type: 'text',
      tags: postTags,
      privacy: newPostPrivacy,
      workoutSessionId: selectedWorkout?.id,
      location: selectedLocation || undefined,
    });
  };

  const clearPostForm = () => {
    setNewPostContent('');
    setNewPostTags([]);
    setSelectedWorkout(null);
    setSelectedLocation('');
    setNewPostPrivacy('global');
  };

  // Generate referral code on first load
  const generateReferralCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 5; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  // Referral handlers
  const handleReferFriend = () => {
    if (!referralCode) {
      setReferralCode(generateReferralCode());
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referralCode);
    toast({ title: "Referral code copied to clipboard!" });
  };

  const sendTextMessage = () => {
    const message = `Hey! Join me on LiftBud with my referral code: ${referralCode}. We'll both get a free month when you sign up! 💪`;
    const url = `sms:?body=${encodeURIComponent(message)}`;
    window.open(url);
  };

  const sendEmail = () => {
    const subject = "Join me on LiftBud!";
    const body = `Hey!\n\nI've been using LiftBud to track my workouts and it's amazing! Join me with my referral code: ${referralCode}\n\nWe'll both get a free month when you sign up!\n\nCheck it out and let's motivate each other! 💪`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
  };

  // Location handlers
  const handleSelectLocation = (location: string) => {
    setSelectedLocation(location);
    setIsLocationDialogOpen(false);
    setLocationSearchQuery('');
  };

  // Mock location search results for demonstration
  const mockLocationResults = [
    "Gold's Gym - Downtown",
    "Planet Fitness - Main Street",
    "24 Hour Fitness - West Side",
    "LA Fitness - Shopping Center",
    "Anytime Fitness - Oak Avenue",
    "Central Park - Running Track",
    "Community Recreation Center",
    "CrossFit Box - Industrial District"
  ].filter(location => 
    location.toLowerCase().includes(locationSearchQuery.toLowerCase())
  ).slice(0, 5);

  const handleUpdateInterests = (interests: string[]) => {
    updateInterestsMutation.mutate({ interests });
  };

  const handleExpandInterests = () => {
    setIsInterestsExpanded(true);
    setTempInterests([...userInterests]);
  };

  const handleSaveInterests = () => {
    updateInterestsMutation.mutate({ interests: tempInterests });
    setIsInterestsExpanded(false);
  };

  const handleCancelInterests = () => {
    setIsInterestsExpanded(false);
    setTempInterests([]);
  };

  const toggleTempInterest = (interest: string) => {
    setTempInterests(prev => 
      prev.includes(interest) 
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const userInterests = userData?.interests || [];

  // Mock data for demonstration since we don't have real posts yet
  const mockFriendsPosts = [
    {
      id: "1",
      userId: "friend1",
      content: "Just crushed leg day! Squatted my body weight for the first time 💪",
      type: "text",
      tags: ["Extreme Lifting"],
      privacy: "global" as const,
      likesCount: 12,
      commentsCount: 3,
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      user: { username: "Alex Chen", profileImage: null },
    },
    {
      id: "2", 
      userId: "friend2",
      content: "Early morning 5K run complete! The sunrise made it so worth getting up early 🌅",
      type: "text",
      tags: ["Running"],
      privacy: "friends" as const,
      likesCount: 24,
      commentsCount: 7,
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      user: { username: "Sarah Kim", profileImage: null },
    },
  ];

  const mockGlobalPosts = [
    {
      id: "3",
      userId: "global1",
      content: "Week 3 of my weight loss journey - down 8 pounds! Small changes add up to big results 🎯",
      type: "text", 
      tags: ["Dieting Goals", "Getting Started"],
      privacy: "global" as const,
      likesCount: 45,
      commentsCount: 12,
      createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
      user: { username: "Emma Wilson", profileImage: null },
    },
    {
      id: "4",
      userId: "global2", 
      content: "Recovery day stretching routine. Your muscles grow during rest, not just during workouts! 🧘‍♀️",
      type: "text",
      tags: ["Recovery", "Athletes"], 
      privacy: "global" as const,
      likesCount: 67,
      commentsCount: 23,
      createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      user: { username: "David Lee", profileImage: null },
    },
  ];

  // Use mock data for now, fallback to API data when available
  const displayPosts = activeTab === 'friends' 
    ? (friendsPosts.length > 0 ? friendsPosts : mockFriendsPosts)
    : (globalPosts.length > 0 ? globalPosts : mockGlobalPosts);

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card px-4 py-6 card-shadow">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Social</h1>
          <div className="flex items-center space-x-2">
            {/* Refer Button */}
            <Dialog open={isReferralDialogOpen} onOpenChange={setIsReferralDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-purple-600 hover:bg-purple-700 text-white">
                  <Gift className="w-4 h-4 mr-2" />
                  Refer
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle className="text-center">Refer a Friend</DialogTitle>
                  <DialogDescription className="text-center">
                    Share your referral code with friends
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold mb-2 text-foreground">{referralCode}</div>
                    <p className="text-sm text-muted-foreground">
                      Share this code with friends. When they sign up, you'll both get a free month!
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-3">
                    <Button
                      variant="outline"
                      onClick={copyToClipboard}
                      className="flex flex-col items-center p-4 h-auto bg-gray-50 hover:bg-gray-100 border-gray-300"
                    >
                      <Copy className="w-5 h-5 mb-1 text-gray-600" />
                      <span className="text-xs text-gray-700">Copy</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={sendTextMessage}
                      className="flex flex-col items-center p-4 h-auto bg-green-50 hover:bg-green-100 border-green-300"
                    >
                      <MessageCircle className="w-5 h-5 mb-1 text-green-600" />
                      <span className="text-xs text-green-700">Message</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={sendEmail}
                      className="flex flex-col items-center p-4 h-auto bg-red-50 hover:bg-red-100 border-red-300"
                    >
                      <Mail className="w-5 h-5 mb-1 text-red-600" />
                      <span className="text-xs text-red-700">Email</span>
                    </Button>
                  </div>
                  
                  <div className="bg-muted/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground text-center">
                      When your friend uses your referral code to sign up, you'll both receive a free month of premium features!
                    </p>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* Create Post Button */}
            <Dialog open={isPostDialogOpen} onOpenChange={setIsPostDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                  <Plus className="w-4 h-4 mr-2" />
                  Post
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Create a Post</DialogTitle>
                  <DialogDescription>
                    Share your fitness journey with the community
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  {/* Tags Selection - Above text area */}
                  <div className="border-b pb-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-medium">Tags (required)</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsTagsDropdownOpen(!isTagsDropdownOpen)}
                        className="text-green-600 border-green-200 hover:bg-green-50"
                      >
                        <Hash className="w-4 h-4 mr-2" />
                        Select Tags
                        {isTagsDropdownOpen ? <ChevronUp className="w-4 h-4 ml-2" /> : <ChevronDown className="w-4 h-4 ml-2" />}
                      </Button>
                    </div>
                    
                    {/* Selected Tags Display */}
                    {newPostTags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {newPostTags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full"
                          >
                            {tag}
                            <button
                              onClick={() => setNewPostTags(newPostTags.filter(t => t !== tag))}
                              className="ml-2 hover:text-green-900"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    
                    {/* Tags Dropdown */}
                    {isTagsDropdownOpen && (
                      <div className="space-y-2 p-3 border rounded-lg bg-muted/20">
                        {['Running', 'Extreme Lifting', 'Dieting Goals', 'Getting Started', 'Athletes', 'Recovery'].map((tag) => (
                          <div key={tag} className="flex items-center space-x-2">
                            <Checkbox
                              id={`post-tag-${tag}`}
                              checked={newPostTags.includes(tag)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setNewPostTags([...newPostTags, tag]);
                                } else {
                                  setNewPostTags(newPostTags.filter(t => t !== tag));
                                }
                              }}
                            />
                            <label 
                              htmlFor={`post-tag-${tag}`}
                              className="text-sm cursor-pointer flex-1"
                            >
                              {tag}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Main Text Area */}
                  <Textarea
                    placeholder="What's happening with your fitness journey?"
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    className="min-h-[120px] border-0 resize-none text-lg placeholder:text-muted-foreground focus-visible:ring-0"
                  />
                  
                  {/* Selected Workout Display */}
                  {selectedWorkout && (
                    <div className="bg-muted/30 rounded-lg p-3 border">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Dumbbell className="w-4 h-4 text-green-600" />
                          <span className="font-medium">{selectedWorkout.name}</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setSelectedWorkout(null)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        {(selectedWorkout as any).duration || 'Unknown'} min • {selectedWorkout.exercises?.length || 0} exercises
                      </div>
                    </div>
                  )}

                  {/* Selected Location Display */}
                  {selectedLocation && (
                    <div className="mb-4 p-3 border rounded-lg bg-green-50 dark:bg-green-950/20">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <MapPin className="w-4 h-4 mr-2 text-green-600" />
                          <span className="text-sm font-medium text-foreground">{selectedLocation}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedLocation('')}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Media and Actions Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-t pt-3 space-y-3 sm:space-y-0">
                    <div className="flex items-center space-x-1 flex-wrap">
                      <Button variant="ghost" size="sm" className="text-green-600 hover:text-green-700 hover:bg-green-50">
                        <Image className="w-4 h-4 mr-1" />
                        Media
                      </Button>
                      
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-green-600 hover:text-green-700 hover:bg-green-50">
                            <Dumbbell className="w-4 h-4 mr-1" />
                            Workout
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Share a Workout</DialogTitle>
                            <DialogDescription>
                              Select a previous workout to share with your post
                            </DialogDescription>
                          </DialogHeader>
                          <div className="max-h-60 overflow-y-auto space-y-2">
                            {workoutSessions.length === 0 ? (
                              <p className="text-center text-muted-foreground py-4">
                                No workouts found. Complete a workout first!
                              </p>
                            ) : (
                              workoutSessions.slice(0, 10).map((session) => (
                                <Card 
                                  key={session.id} 
                                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${
                                    selectedWorkout?.id === session.id ? 'border-green-500 bg-green-50' : ''
                                  }`}
                                  onClick={() => {
                                    setSelectedWorkout(session);
                                  }}
                                >
                                  <CardContent className="p-3">
                                    <div className="flex items-center justify-between">
                                      <div>
                                        <h4 className="font-medium">{session.name}</h4>
                                        <p className="text-sm text-muted-foreground">
                                          {new Date((session as any).startedAt || (session as any).createdAt || Date.now()).toLocaleDateString()} • {(session as any).duration || 'Unknown'} min
                                        </p>
                                      </div>
                                      {selectedWorkout?.id === session.id && (
                                        <Check className="w-5 h-5 text-green-600" />
                                      )}
                                    </div>
                                  </CardContent>
                                </Card>
                              ))
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      <Button variant="ghost" size="sm" className="text-green-600 hover:text-green-700 hover:bg-green-50">
                        <Calendar className="w-4 h-4 mr-1" />
                        Schedule
                      </Button>
                      
                      <Dialog open={isLocationDialogOpen} onOpenChange={setIsLocationDialogOpen}>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="sm" className="text-green-600 hover:text-green-700 hover:bg-green-50">
                            <MapPin className="w-4 h-4 mr-1" />
                            Location
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add Location</DialogTitle>
                            <DialogDescription>
                              Search for gyms, parks, or any location to add to your post
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div className="relative">
                              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                              <Input
                                placeholder="Search for gyms, parks, addresses..."
                                value={locationSearchQuery}
                                onChange={(e) => setLocationSearchQuery(e.target.value)}
                                className="pl-10"
                              />
                            </div>
                            
                            {locationSearchQuery.length > 0 && (
                              <div className="space-y-2 max-h-60 overflow-y-auto">
                                {mockLocationResults.map((location, index) => (
                                  <Button
                                    key={index}
                                    variant="ghost"
                                    className="w-full justify-start text-left h-auto p-3"
                                    onClick={() => handleSelectLocation(location)}
                                  >
                                    <MapPin className="w-4 h-4 mr-3 text-green-600 flex-shrink-0" />
                                    <div>
                                      <div className="font-medium">{location}</div>
                                      <div className="text-sm text-muted-foreground">Fitness Location</div>
                                    </div>
                                  </Button>
                                ))}
                                {mockLocationResults.length === 0 && (
                                  <div className="text-center py-4 text-muted-foreground">
                                    No locations found for "{locationSearchQuery}"
                                  </div>
                                )}
                              </div>
                            )}
                            
                            {locationSearchQuery.length === 0 && (
                              <div className="text-center py-8 text-muted-foreground">
                                <MapPin className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                                <p>Start typing to search for locations</p>
                              </div>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                    
                    <div className="flex items-center space-x-2 justify-end sm:justify-start">
                      <Select value={newPostPrivacy} onValueChange={(value: 'global' | 'friends') => setNewPostPrivacy(value)}>
                        <SelectTrigger className="w-28 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="global">🌍 Everyone</SelectItem>
                          <SelectItem value="friends">👥 Friends</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Button 
                        onClick={handleCreatePost}
                        disabled={createPostMutation.isPending || (!newPostContent.trim() && !selectedWorkout)}
                        className="bg-green-600 hover:bg-green-700 text-white px-4"
                        size="sm"
                      >
                        {createPostMutation.isPending ? "Posting..." : "Post"}
                      </Button>
                    </div>
                  </div>

                  {/* Selected Tags Display */}
                  {newPostTags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-4">
                      {newPostTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full"
                        >
                          #{tag.toLowerCase().replace(/\s+/g, '')}
                          <button
                            onClick={() => setNewPostTags(newPostTags.filter(t => t !== tag))}
                            className="ml-1 text-green-600 hover:text-green-800"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <main className="px-4 py-0 pb-20">
        {/* Feed Tabs */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'friends' | 'global')} className="mb-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="friends" className="flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>Friends Feed</span>
            </TabsTrigger>
            <TabsTrigger value="global" className="flex items-center space-x-2">
              <Globe className="w-4 h-4" />
              <span>Global Feed</span>
            </TabsTrigger>
          </TabsList>

          {/* Friends Feed */}
          <TabsContent value="friends" className="space-y-4">
            {displayPosts.map((post) => (
              <Card key={post.id} className="bg-card card-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground">{(post as any).user?.username || 'Unknown User'}</h3>
                      <p className="text-sm text-muted-foreground">
                        {post.createdAt ? new Date(post.createdAt).toLocaleString() : 'Unknown date'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="mb-3">
                    <p className="text-foreground leading-relaxed">{post.content}</p>
                  </div>

                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <div className="flex items-center space-x-4">
                      <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                        <Heart className="w-4 h-4 mr-1" />
                        {post.likesCount}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-muted-foreground">
                        <MessageCircle className="w-4 h-4 mr-1" />
                        {post.commentsCount}
                      </Button>
                    </div>
                    <Button variant="ghost" size="sm" className="text-muted-foreground">
                      <Share2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          {/* Global Feed */}
          <TabsContent value="global" className="space-y-4">
            {/* User Interests Display - Only on Global Feed */}
            <Card className="mb-4 bg-card card-shadow">
              <CardContent className="p-4">
                {!isInterestsExpanded ? (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-foreground">Your Interests</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleExpandInterests}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Settings className="w-4 h-4 mr-1" />
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </div>
                    {userInterests.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {userInterests.map((interest) => (
                          <span
                            key={interest}
                            className="inline-flex items-center px-3 py-1 bg-primary/10 text-primary text-sm rounded-full"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm">
                        No interests selected. Click the settings icon to add some!
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-medium text-foreground">Edit Your Interests</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleCancelInterests}
                      >
                        <ChevronUp className="w-4 h-4" />
                      </Button>
                    </div>
                    
                    {/* Interest Categories */}
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-medium text-sm text-muted-foreground mb-3 uppercase tracking-wide">
                          Fitness Interests
                        </h4>
                        <div className="grid grid-cols-1 gap-3">
                          {['Running', 'Extreme Lifting', 'Dieting Goals', 'Getting Started', 'Athletes', 'Recovery'].map((interest) => (
                            <div key={interest} className="flex items-center space-x-3">
                              <Checkbox
                                id={interest}
                                checked={tempInterests.includes(interest)}
                                onCheckedChange={() => toggleTempInterest(interest)}
                              />
                              <label 
                                htmlFor={interest}
                                className="text-sm cursor-pointer flex-1"
                              >
                                {interest}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center justify-end space-x-2 mt-6 pt-4 border-t">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelInterests}
                        disabled={updateInterestsMutation.isPending}
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveInterests}
                        disabled={updateInterestsMutation.isPending}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Check className="w-4 h-4 mr-1" />
                        {updateInterestsMutation.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            {displayPosts.map((post) => (
              <Card key={post.id} className="bg-card card-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                      <Globe className="w-5 h-5 text-accent" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground">{(post as any).user?.username || 'Unknown User'}</h3>
                      <p className="text-sm text-muted-foreground">
                        {post.createdAt ? new Date(post.createdAt).toLocaleString() : 'Unknown date'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="mb-3">
                    <p className="text-foreground leading-relaxed">{post.content}</p>
                  </div>

                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-3 py-1 bg-green-100 text-green-700 text-sm rounded-full font-medium"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <div className="flex items-center space-x-4">
                      <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                        <Heart className="w-4 h-4 mr-1" />
                        {post.likesCount}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-muted-foreground">
                        <MessageCircle className="w-4 h-4 mr-1" />
                        {post.commentsCount}
                      </Button>
                    </div>
                    <Button variant="ghost" size="sm" className="text-muted-foreground">
                      <Share2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>

        
      </main>

      <BottomNav currentPage="social" />
    </div>
  );
}