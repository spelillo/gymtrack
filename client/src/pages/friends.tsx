import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { UserProfileModal } from "@/components/UserProfileModal";
import { useToast } from "@/hooks/use-toast";
import BottomNav from "@/components/bottom-nav";
import { GpsMap } from "@/components/gps-map";
import { Search, UserPlus, Check, X, Clock, Users, Dumbbell, Eye, MapPin, Route, Settings, UserMinus, Trash2, Heart, MessageCircle, Send } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getStoredProfileImageUrl } from "@/lib/runtime-config";

interface FriendRequest {
  id: string;
  userId: string;
  friendId: string;
  status: "pending" | "accepted";
  requestedBy: string;
  createdAt: string;
  username: string;
  profileImage?: string;
}

interface User {
  id: string;
  username: string;
  profileImage?: string;
  streak: number;
}

interface WorkoutSessionFeed {
  id: string;
  userId: string;
  username: string;
  profileImage?: string;
  name: string;
  startTime: string;
  endTime?: string;
  totalDuration?: number;
  exercises: Array<{
    name: string;
    sets: Array<{
      reps: number;
      weight?: number;
      completed: boolean;
    }>;
  }>;
  // GPS tracking fields for cardio workouts
  hasGpsTracking?: boolean;
  gpsData?: {
    points: Array<{
      latitude: number;
      longitude: number;
      timestamp: number;
      accuracy?: number;
      altitude?: number;
      speed?: number;
    }>;
    distance?: number;
    maxSpeed?: number;
    averageSpeed?: number;
  };
}

interface SocialPostFeed {
  id: string;
  userId: string;
  username?: string;
  profileImage?: string;
  likesCount: number;
  commentsCount: number;
  content: string;
  type: string;
  privacy?: string;
  createdAt: string;
}

type FeedItem = (WorkoutSessionFeed | SocialPostFeed) & {
  type: 'workout_session' | 'social_post';
};

export default function Friends() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWorkout, setSelectedWorkout] = useState<WorkoutSessionFeed | null>(null);
  const [selectedUser, setSelectedUser] = useState<{ id: string; username: string } | null>(null);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false);
  const [showComments, setShowComments] = useState<string | null>(null);
  const [newComment, setNewComment] = useState("");
  const [userLikes, setUserLikes] = useState<Record<string, boolean>>({});
  const [postComments, setPostComments] = useState<Record<string, any[]>>({});
  const [isManageFriendsOpen, setIsManageFriendsOpen] = useState(false);
  const [friendToRemove, setFriendToRemove] = useState<{ id: string; username: string } | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  // Search users query
  const { data: searchResults = [], isLoading: isSearching } = useQuery({
    queryKey: ["/api/friends/search", searchQuery, user?.id],
    enabled: searchQuery.length > 0 && !!user?.id,
    queryFn: async () => {
      const response = await fetch(`/api/friends/search?query=${encodeURIComponent(searchQuery)}&userId=${user!.id}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });

  // Friend requests query  
  const { data: friendRequests = [] } = useQuery({
    queryKey: ["/api/friends/requests", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const response = await fetch(`/api/friends/requests?userId=${user!.id}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });

  // Friends feed query (now includes both workouts and social posts)
  const { data: friendsFeed = [] } = useQuery<FeedItem[]>({
    queryKey: ["/api/posts/feed", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const response = await fetch(`/api/posts/feed/${user!.id}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });

  // Current friends query
  const { data: currentFriends = [] } = useQuery({
    queryKey: ["/api/friends", user?.id],
    enabled: !!user?.id && isManageFriendsOpen,
    queryFn: async () => {
      const response = await fetch(`/api/friends/${user!.id}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
  });

  // Send friend request mutation
  const sendRequestMutation = useMutation({
    mutationFn: async (friendId: string) => {
      await apiRequest("POST", `/api/friends/request/${friendId}`, { userId: user!.id });
    },
    onSuccess: () => {
      toast({
        title: "Friend request sent!",
        description: "Your friend request has been sent successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/search"] });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/requests"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send friend request.",
        variant: "destructive",
      });
    },
  });

  // Accept friend request mutation
  const acceptRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      await apiRequest("POST", `/api/friends/accept/${requestId}`);
    },
    onSuccess: () => {
      toast({
        title: "Friend request accepted!",
        description: "You are now friends!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/feed"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to accept friend request.",
        variant: "destructive",
      });
    },
  });

  // Decline friend request mutation
  const declineRequestMutation = useMutation({
    mutationFn: async (requestId: string) => {
      await apiRequest("POST", `/api/friends/decline/${requestId}`);
    },
    onSuccess: () => {
      toast({
        title: "Friend request declined",
        description: "The friend request has been declined.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/requests"] });
    },
    onError: (error) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to decline friend request.",
        variant: "destructive",
      });
    },
  });

  // Remove friend mutation
  const removeFriendMutation = useMutation({
    mutationFn: async ({ userId, friendId }: { userId: string; friendId: string }) => {
      const response = await fetch(`/api/friends/${userId}/${friendId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Friend removed",
        description: "Friend has been removed from your friends list.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
      queryClient.invalidateQueries({ queryKey: ["/api/friends/feed"] });
      setFriendToRemove(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove friend.",
        variant: "destructive",
      });
    },
  });

  // Like post mutation
  const likePostMutation = useMutation({
    mutationFn: async ({ postId, isLiked }: { postId: string; isLiked: boolean }) => {
      const method = isLiked ? "DELETE" : "POST";
      const response = await fetch(`/api/posts/${postId}/like`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id }),
      });
      if (!response.ok) throw new Error("Failed to update like");
      return { postId, isLiked };
    },
    onSuccess: ({ postId, isLiked }) => {
      setUserLikes(prev => ({ ...prev, [postId]: !isLiked }));
      queryClient.invalidateQueries({ queryKey: ["/api/posts/feed", user?.id] });
    },
    onError: (error) => {
      console.error("Like post error:", error);
      toast({
        title: "Error",
        description: "Failed to update like. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Comment on post mutation
  const commentPostMutation = useMutation({
    mutationFn: async ({ postId, content }: { postId: string; content: string }) => {
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user?.id, content }),
      });
      if (!response.ok) throw new Error("Failed to add comment");
      return response.json();
    },
    onSuccess: (newComment, { postId }) => {
      setPostComments(prev => ({ 
        ...prev, 
        [postId]: [...(prev[postId] || []), newComment] 
      }));
      setNewComment("");
      queryClient.invalidateQueries({ queryKey: ["/api/posts/feed", user?.id] });
      toast({
        title: "Success",
        description: "Comment added successfully!",
      });
    },
    onError: (error) => {
      console.error("Comment post error:", error);
      toast({
        title: "Error",
        description: "Failed to add comment. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSendRequest = (friendId: string) => {
    sendRequestMutation.mutate(friendId);
  };

  const handleAcceptRequest = (requestId: string) => {
    acceptRequestMutation.mutate(requestId);
  };

  const handleDeclineRequest = (requestId: string) => {
    declineRequestMutation.mutate(requestId);
  };

  const handleRemoveFriend = (friendId: string, friendUsername: string) => {
    setFriendToRemove({ id: friendId, username: friendUsername });
  };

  const confirmRemoveFriend = () => {
    if (friendToRemove && user) {
      removeFriendMutation.mutate({ userId: user.id, friendId: friendToRemove.id });
    }
  };

  const handleViewWorkout = (workout: WorkoutSessionFeed) => {
    setSelectedWorkout(workout);
  };

  const handleLikePost = (postId: string) => {
    const isLiked = userLikes[postId] || false;
    likePostMutation.mutate({ postId, isLiked });
  };

  const handleCommentClick = (postId: string) => {
    setShowComments(showComments === postId ? null : postId);
  };

  const handleSubmitComment = (postId: string) => {
    if (newComment.trim() && newComment.length <= 100) {
      commentPostMutation.mutate({ postId, content: newComment.trim() });
    }
  };

  const isWorkoutSession = (item: FeedItem): item is WorkoutSessionFeed & { type: 'workout_session' } => {
    return item.type === 'workout_session';
  };

  const isSocialPost = (item: FeedItem): item is SocialPostFeed & { type: 'social_post' } => {
    return item.type === 'social_post';
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m`;
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 60) {
      return `${diffInMinutes}m ago`;
    } else if (diffInMinutes < 1440) {
      return `${Math.floor(diffInMinutes / 60)}h ago`;
    } else {
      return `${Math.floor(diffInMinutes / 1440)}d ago`;
    }
  };

  const formatDistanceInMiles = (meters: number): string => {
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
      return `${Math.round(meters)} ft`;
    }
    return `${miles.toFixed(2)} mi`;
  };

  const formatSpeedInMph = (metersPerSecond: number): string => {
    const mph = metersPerSecond * 2.237;
    return `${mph.toFixed(1)} mph`;
  };

  const getWorkoutDisplayName = (session: WorkoutSessionFeed): string => {
    // For GPS/cardio workouts, create meaningful names
    if (session.hasGpsTracking && session.gpsData) {
      if (session.name.toLowerCase().includes('running')) {
        return 'Running Session';
      } else if (session.name.toLowerCase().includes('jogging')) {
        return 'Jogging Session';
      } else if (session.name.toLowerCase().includes('walking')) {
        return 'Walking Session';
      } else if (session.name.toLowerCase().includes('cycling') || session.name.toLowerCase().includes('bike')) {
        return 'Cycling Session';
      } else {
        return 'Cardio Workout'; // Generic fallback
      }
    }
    
    // For weightlifting workouts, use existing logic or improve naming
    if (session.name && !session.name.toLowerCase().includes('workout session')) {
      return session.name;
    }
    
    // Generate names based on exercises for weightlifting
    const exerciseNames = session.exercises.map(ex => ex.name.toLowerCase());
    
    // Common workout patterns
    if (exerciseNames.some(name => name.includes('chest') || name.includes('bench'))) {
      return 'Push Day';
    } else if (exerciseNames.some(name => name.includes('squat') || name.includes('leg'))) {
      return 'Leg Day';
    } else if (exerciseNames.some(name => name.includes('back') || name.includes('pull') || name.includes('row'))) {
      return 'Pull Day';
    } else if (exerciseNames.some(name => name.includes('arm') || name.includes('bicep') || name.includes('tricep'))) {
      return 'Arm Day';
    } else if (exerciseNames.some(name => name.includes('shoulder') || name.includes('press'))) {
      return 'Shoulder Day';
    } else {
      return session.name || 'Workout Session';
    }
  };

  const handleUsernameClick = (userId: string, username: string) => {
    setSelectedUser({ id: userId, username });
    setIsUserProfileModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Friends</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsManageFriendsOpen(true)}
            data-testid="button-manage-friends"
          >
            <Settings className="w-4 h-4 mr-2" />
            Manage Friends
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-6">
        {/* Search Section */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Search className="w-5 h-5" />
            Find Friends
          </h2>
          
          <div className="relative">
            <Input
              placeholder="Search by username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-friend-search"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          </div>

          {/* Search Results */}
          {searchQuery && (
            <div className="space-y-2">
              {isSearching ? (
                <p className="text-muted-foreground text-center py-4">Searching...</p>
              ) : searchResults.length > 0 ? (
                searchResults.map((user: User) => (
                  <Card key={user.id} data-testid={`card-search-result-${user.id}`}>
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                            {user.profileImage ? (
                              <img src={user.profileImage} alt={user.username} className="w-10 h-10 rounded-full object-cover" />
                            ) : (
                              <span className="font-semibold">{user.username[0].toUpperCase()}</span>
                            )}
                          </div>
                          <div>
                            <p className="font-medium" data-testid={`text-username-${user.id}`}>{user.username}</p>
                            <p className="text-sm text-muted-foreground">{user.streak} day streak</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleSendRequest(user.id)}
                          disabled={sendRequestMutation.isPending}
                          data-testid={`button-add-friend-${user.id}`}
                        >
                          <UserPlus className="w-4 h-4 mr-1" />
                          Add
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="text-muted-foreground text-center py-4">No users found</p>
              )}
            </div>
          )}
        </div>

        {/* Friend Requests Section */}
        {friendRequests.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Friend Requests
              <Badge variant="secondary">{friendRequests.length}</Badge>
            </h2>
            
            <div className="space-y-2">
              {friendRequests.map((request: FriendRequest) => (
                <Card key={request.id} data-testid={`card-friend-request-${request.id}`}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                          {request.profileImage ? (
                            <img src={request.profileImage} alt={request.username} className="w-10 h-10 rounded-full object-cover" />
                          ) : (
                            <span className="font-semibold">{request.username[0].toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium" data-testid={`text-request-username-${request.id}`}>{request.username}</p>
                          <p className="text-sm text-muted-foreground">
                            {formatTimeAgo(request.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleAcceptRequest(request.id)}
                          disabled={acceptRequestMutation.isPending}
                          data-testid={`button-accept-${request.id}`}
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeclineRequest(request.id)}
                          disabled={declineRequestMutation.isPending}
                          data-testid={`button-decline-${request.id}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Social Feed Section */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Users className="w-5 h-5" />
            Friends Activity
          </h2>
          
          {friendsFeed.length > 0 ? (
            <div className="space-y-4">
              {friendsFeed.map((item: FeedItem) => {
                if (isWorkoutSession(item)) {
                  return (
                    <Card 
                      key={item.id} 
                      data-testid={`card-workout-feed-${item.id}`}
                      className="cursor-pointer hover:bg-secondary/5 transition-colors"
                      onClick={() => handleViewWorkout(item)}
                    >
                      <CardContent className="p-4">
                        <div className="space-y-3">
                          {/* User info and timestamp */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 bg-secondary rounded-full overflow-hidden flex items-center justify-center">
                                {item.profileImage ? (
                                  <img 
                                    src={getStoredProfileImageUrl(item.profileImage)}
                                    alt={`${item.username}'s profile`}
                                    className="w-full h-full object-cover"
                                    data-testid={`img-feed-profile-${item.id}`}
                                  />
                                ) : (
                                  <span className="text-sm font-semibold">{item.username[0].toUpperCase()}</span>
                                )}
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUsernameClick(item.userId, item.username);
                                }}
                                className="font-medium text-foreground hover:text-primary transition-colors text-left"
                                data-testid={`button-feed-username-${item.id}`}
                              >
                                {item.username}
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-muted-foreground">
                                {formatTimeAgo(item.startTime)}
                              </span>
                              <Eye className="w-4 h-4 text-muted-foreground" />
                            </div>
                          </div>
                          
                          {/* Workout details */}
                          <div>
                            <h3 className="font-semibold" data-testid={`text-workout-name-${item.id}`}>{getWorkoutDisplayName(item)}</h3>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                              {item.hasGpsTracking && item.gpsData ? (
                                <>
                                  <span className="flex items-center gap-1">
                                    <MapPin className="w-3 h-3" />
                                    {formatDistanceInMiles(item.gpsData.distance || 0)}
                                  </span>
                                  <span>{formatSpeedInMph(item.gpsData.averageSpeed || 0)}</span>
                                </>
                              ) : (
                                <span>{item.exercises.length} exercises</span>
                              )}
                              {item.totalDuration && (
                                <span>{formatDuration(item.totalDuration)}</span>
                              )}
                            </div>
                          </div>
                          
                          {/* Exercise summary or GPS summary */}
                          {item.hasGpsTracking && item.gpsData ? (
                            <div className="grid grid-cols-3 gap-2 text-center py-2 bg-green-500/10 rounded-lg">
                              <div>
                                <div className="font-bold text-foreground">
                                  {formatDistanceInMiles(item.gpsData.distance || 0)}
                                </div>
                                <div className="text-xs text-muted-foreground">Distance</div>
                              </div>
                              <div>
                                <div className="font-bold text-foreground">
                                  {formatSpeedInMph(item.gpsData.averageSpeed || 0)}
                                </div>
                                <div className="text-xs text-muted-foreground">Avg Speed</div>
                              </div>
                              <div>
                                <div className="font-bold text-foreground flex items-center justify-center gap-1">
                                  <MapPin className="w-3 h-3 text-green-500" />
                                  GPS
                                </div>
                                <div className="text-xs text-muted-foreground">Tracked</div>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-2">
                              {item.exercises.slice(0, 3).map((exercise, index) => (
                                <Badge key={index} variant="outline">
                                  {exercise.name}
                                </Badge>
                              ))}
                              {item.exercises.length > 3 && (
                                <Badge variant="outline">
                                  +{item.exercises.length - 3} more
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                } else if (isSocialPost(item)) {
                  return (
                    <Card 
                      key={item.id} 
                      data-testid={`card-social-post-${item.id}`}
                      className="hover:bg-secondary/5 transition-colors"
                    >
                      <CardContent className="p-4">
                        <div className="space-y-3">
                          {/* User info and timestamp */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 bg-secondary rounded-full overflow-hidden flex items-center justify-center">
                                {item.profileImage ? (
                                  <img 
                                    src={getStoredProfileImageUrl(item.profileImage)}
                                    alt={`${item.username}'s profile`}
                                    className="w-full h-full object-cover"
                                    data-testid={`img-post-profile-${item.id}`}
                                  />
                                ) : (
                                  <span className="text-sm font-semibold">{item.username?.[0]?.toUpperCase()}</span>
                                )}
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleUsernameClick(item.userId, item.username || 'Unknown');
                                }}
                                className="font-medium text-foreground hover:text-primary transition-colors text-left"
                                data-testid={`button-post-username-${item.id}`}
                              >
                                {item.username || 'Unknown User'}
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-muted-foreground">
                                {formatTimeAgo(item.createdAt)}
                              </span>
                            </div>
                          </div>
                          
                          {/* Post content */}
                          <div className="text-foreground leading-relaxed" data-testid={`text-post-content-${item.id}`}>
                            {item.content}
                          </div>

                          {/* Like and Comment Actions */}
                          <div className="flex items-center justify-between pt-2 border-t">
                            <div className="flex items-center gap-4">
                              {/* Like Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLikePost(item.id);
                                }}
                                className="flex items-center gap-1 text-muted-foreground hover:text-pink-500 transition-colors"
                                data-testid={`button-like-${item.id}`}
                                disabled={likePostMutation.isPending}
                              >
                                <Heart 
                                  className={`w-4 h-4 ${userLikes[item.id] ? 'fill-pink-500 text-pink-500' : ''}`}
                                />
                                <span className="text-sm">{item.likesCount || 0}</span>
                              </button>

                              {/* Comment Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCommentClick(item.id);
                                }}
                                className="flex items-center gap-1 text-muted-foreground hover:text-blue-500 transition-colors"
                                data-testid={`button-comment-${item.id}`}
                              >
                                <MessageCircle className="w-4 h-4" />
                                <span className="text-sm">{item.commentsCount || 0}</span>
                              </button>
                            </div>
                          </div>

                          {/* Comments Section */}
                          {showComments === item.id && (
                            <div className="mt-3 space-y-3 border-t pt-3">
                              {/* Existing Comments */}
                              {postComments[item.id]?.map((comment: any) => (
                                <div key={comment.id} className="flex gap-2">
                                  <span className="font-medium text-sm">{comment.username}:</span>
                                  <span className="text-sm">{comment.content}</span>
                                </div>
                              ))}
                              
                              {/* Add Comment Input */}
                              <div className="flex gap-2">
                                <Textarea
                                  value={newComment}
                                  onChange={(e) => setNewComment(e.target.value)}
                                  placeholder="Add a comment..."
                                  maxLength={100}
                                  rows={2}
                                  className="flex-1 resize-none"
                                  data-testid={`textarea-comment-${item.id}`}
                                />
                                <Button
                                  onClick={() => handleSubmitComment(item.id)}
                                  disabled={!newComment.trim() || newComment.length > 100 || commentPostMutation.isPending}
                                  size="sm"
                                  data-testid={`button-submit-comment-${item.id}`}
                                >
                                  <Send className="w-4 h-4" />
                                </Button>
                              </div>
                              <div className="text-xs text-muted-foreground text-right">
                                {newComment.length}/100 characters
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                }
                return null;
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No friend activity yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Add friends to see their workouts here!
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Workout Detail Modal */}
      <Dialog open={!!selectedWorkout} onOpenChange={() => setSelectedWorkout(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedWorkout && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Dumbbell className="w-5 h-5" />
                  {selectedWorkout.name}
                </DialogTitle>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span>By {selectedWorkout.username}</span>
                  <span>{formatTimeAgo(selectedWorkout.startTime)}</span>
                  {selectedWorkout.totalDuration && (
                    <span>{formatDuration(selectedWorkout.totalDuration)}</span>
                  )}
                </div>
              </DialogHeader>
              
              <div className="space-y-4 mt-4">
                {/* GPS Route Map for cardio workouts */}
                {selectedWorkout.hasGpsTracking && selectedWorkout.gpsData && selectedWorkout.gpsData.points && selectedWorkout.gpsData.points.length > 0 && (
                  <div>
                    <h4 className="font-medium text-foreground mb-3 flex items-center">
                      <Route className="w-4 h-4 mr-2 text-green-500" />
                      GPS Route
                    </h4>
                    <div className="h-48 rounded-lg overflow-hidden">
                      <GpsMap
                        locationHistory={selectedWorkout.gpsData.points.map(point => ({
                          latitude: point.latitude,
                          longitude: point.longitude,
                          accuracy: point.accuracy || 0,
                          speed: point.speed || 0,
                          timestamp: point.timestamp
                        }))}
                        currentLocation={null}
                        isTracking={false}
                        className="w-full h-full"
                      />
                    </div>
                  </div>
                )}
                
                {/* Exercise details for weightlifting workouts */}
                {!selectedWorkout.hasGpsTracking && selectedWorkout.exercises.map((exercise, exerciseIndex) => (
                  <Card key={exerciseIndex}>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg">{exercise.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {exercise.sets.map((set, setIndex) => (
                          <div 
                            key={setIndex} 
                            className={`flex items-center justify-between p-3 rounded-lg border ${
                              set.completed ? 'bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800' : 'bg-muted/50'
                            }`}
                          >
                            <div className="flex items-center gap-4">
                              <Badge variant={set.completed ? "default" : "secondary"}>
                                Set {setIndex + 1}
                              </Badge>
                              <div className="flex items-center gap-6">
                                <div className="text-sm">
                                  <span className="font-medium">{set.reps}</span>
                                  <span className="text-muted-foreground ml-1">reps</span>
                                </div>
                                {set.weight && (
                                  <div className="text-sm">
                                    <span className="font-medium">{set.weight}</span>
                                    <span className="text-muted-foreground ml-1">lbs</span>
                                  </div>
                                )}
                              </div>
                            </div>
                            {set.completed && (
                              <Check className="w-4 h-4 text-green-600" />
                            )}
                          </div>
                        ))}
                      </div>
                      
                      {/* Exercise summary */}
                      <div className="mt-3 pt-3 border-t">
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>{exercise.sets.filter(set => set.completed).length}/{exercise.sets.length} sets completed</span>
                          <span>Total reps: {exercise.sets.reduce((total, set) => total + (set.completed ? set.reps : 0), 0)}</span>
                          {exercise.sets.some(set => set.weight) && (
                            <span>Max weight: {Math.max(...exercise.sets.filter(set => set.weight).map(set => set.weight!))} lbs</span>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {/* Workout summary */}
              <div className="mt-6 p-4 bg-muted/50 rounded-lg">
                <h3 className="font-semibold mb-2">Workout Summary</h3>
                {selectedWorkout.hasGpsTracking && selectedWorkout.gpsData ? (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Distance:</span>
                      <span className="ml-2 font-medium">{formatDistanceInMiles(selectedWorkout.gpsData.distance || 0)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Avg Speed:</span>
                      <span className="ml-2 font-medium">{formatSpeedInMph(selectedWorkout.gpsData.averageSpeed || 0)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Max Speed:</span>
                      <span className="ml-2 font-medium">{formatSpeedInMph(selectedWorkout.gpsData.maxSpeed || 0)}</span>
                    </div>
                    {selectedWorkout.totalDuration && (
                      <div>
                        <span className="text-muted-foreground">Duration:</span>
                        <span className="ml-2 font-medium">{formatDuration(selectedWorkout.totalDuration)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Total Exercises:</span>
                      <span className="ml-2 font-medium">{selectedWorkout.exercises.length}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Total Sets:</span>
                      <span className="ml-2 font-medium">
                        {selectedWorkout.exercises.reduce((total, ex) => total + ex.sets.length, 0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Completed Sets:</span>
                      <span className="ml-2 font-medium">
                        {selectedWorkout.exercises.reduce((total, ex) => total + ex.sets.filter(set => set.completed).length, 0)}
                      </span>
                    </div>
                    {selectedWorkout.totalDuration && (
                      <div>
                        <span className="text-muted-foreground">Duration:</span>
                        <span className="ml-2 font-medium">{formatDuration(selectedWorkout.totalDuration)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Manage Friends Modal */}
      <Dialog open={isManageFriendsOpen} onOpenChange={setIsManageFriendsOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Manage Friends
            </DialogTitle>
          </DialogHeader>
          
          <Tabs defaultValue="friends" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="friends">Current Friends</TabsTrigger>
              <TabsTrigger value="requests">Requests ({friendRequests.length})</TabsTrigger>
              <TabsTrigger value="search">Search & Add</TabsTrigger>
            </TabsList>
            
            {/* Current Friends Tab */}
            <TabsContent value="friends" className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-medium">Your Friends ({currentFriends.length})</h3>
                {currentFriends.length > 0 ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {currentFriends.map((friend: any) => (
                      <Card key={friend.id} data-testid={`card-current-friend-${friend.id}`}>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                                {friend.profileImage ? (
                                  <img 
                                    src={getStoredProfileImageUrl(friend.profileImage)}
                                    alt={friend.username} 
                                    className="w-10 h-10 rounded-full object-cover" 
                                  />
                                ) : (
                                  <span className="font-semibold">{friend.username[0].toUpperCase()}</span>
                                )}
                              </div>
                              <div>
                                <button
                                  onClick={() => {
                                    setSelectedUser({ id: friend.id, username: friend.username });
                                    setIsUserProfileModalOpen(true);
                                  }}
                                  className="font-medium text-foreground hover:text-primary transition-colors text-left"
                                  data-testid={`button-friend-username-${friend.id}`}
                                >
                                  {friend.username}
                                </button>
                                <p className="text-sm text-muted-foreground">
                                  Friends since {new Date(friend.createdAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleRemoveFriend(friend.id, friend.username)}
                              data-testid={`button-remove-friend-${friend.id}`}
                            >
                              <UserMinus className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No friends yet</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Use the Search & Add tab to find friends!
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
            
            {/* Friend Requests Tab */}
            <TabsContent value="requests" className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-medium">Friend Requests</h3>
                {friendRequests.length > 0 ? (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {friendRequests.map((request: FriendRequest) => (
                      <Card key={request.id} data-testid={`card-manage-friend-request-${request.id}`}>
                        <CardContent className="p-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                                {request.profileImage ? (
                                  <img 
                                    src={getStoredProfileImageUrl(request.profileImage)}
                                    alt={request.username} 
                                    className="w-10 h-10 rounded-full object-cover" 
                                  />
                                ) : (
                                  <span className="font-semibold">{request.username[0].toUpperCase()}</span>
                                )}
                              </div>
                              <div>
                                <p className="font-medium" data-testid={`text-manage-request-username-${request.id}`}>{request.username}</p>
                                <p className="text-sm text-muted-foreground">
                                  {formatTimeAgo(request.createdAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleAcceptRequest(request.id)}
                                disabled={acceptRequestMutation.isPending}
                                data-testid={`button-manage-accept-${request.id}`}
                              >
                                <Check className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDeclineRequest(request.id)}
                                disabled={declineRequestMutation.isPending}
                                data-testid={`button-manage-decline-${request.id}`}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No pending friend requests</p>
                  </div>
                )}
              </div>
            </TabsContent>
            
            {/* Search & Add Tab */}
            <TabsContent value="search" className="space-y-4">
              <div className="space-y-4">
                <h3 className="font-medium">Find New Friends</h3>
                
                <div className="relative">
                  <Input
                    placeholder="Search by username..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    data-testid="input-manage-friend-search"
                  />
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                </div>

                {searchQuery && (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {isSearching ? (
                      <p className="text-muted-foreground text-center py-4">Searching...</p>
                    ) : searchResults.length > 0 ? (
                      searchResults.map((user: User) => (
                        <Card key={user.id} data-testid={`card-manage-search-result-${user.id}`}>
                          <CardContent className="p-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-secondary rounded-full flex items-center justify-center">
                                  {user.profileImage ? (
                                    <img 
                                      src={getStoredProfileImageUrl(user.profileImage)}
                                      alt={user.username} 
                                      className="w-10 h-10 rounded-full object-cover" 
                                    />
                                  ) : (
                                    <span className="font-semibold">{user.username[0].toUpperCase()}</span>
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium" data-testid={`text-manage-username-${user.id}`}>{user.username}</p>
                                  <p className="text-sm text-muted-foreground">{user.streak} day streak</p>
                                </div>
                              </div>
                              <Button
                                size="sm"
                                onClick={() => handleSendRequest(user.id)}
                                disabled={sendRequestMutation.isPending}
                                data-testid={`button-manage-add-friend-${user.id}`}
                              >
                                <UserPlus className="w-4 h-4 mr-1" />
                                Add
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    ) : (
                      <p className="text-muted-foreground text-center py-4">No users found</p>
                    )}
                  </div>
                )}
                
                {!searchQuery && (
                  <div className="text-center py-8">
                    <Search className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">Search for users to add as friends</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      Enter a username to start searching
                    </p>
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* Remove Friend Confirmation Dialog */}
      <AlertDialog open={!!friendToRemove} onOpenChange={() => setFriendToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Friend</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{friendToRemove?.username}</strong> from your friends list? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemoveFriend}
              disabled={removeFriendMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-remove-friend"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Remove Friend
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* User Profile Modal */}
      {selectedUser && (
        <UserProfileModal
          userId={selectedUser.id}
          username={selectedUser.username}
          isOpen={isUserProfileModalOpen}
          onClose={() => setIsUserProfileModalOpen(false)}
        />
      )}

      <BottomNav currentPage="friends" />
    </div>
  );
}
