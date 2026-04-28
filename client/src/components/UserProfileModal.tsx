import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { User, Dumbbell, Clock, TrendingUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getStoredProfileImageUrl } from "@/lib/runtime-config";

interface UserProfileModalProps {
  userId: string;
  username: string;
  isOpen: boolean;
  onClose: () => void;
}

interface UserStats {
  user: {
    id: string;
    username: string;
    profileImage?: string;
  };
  stats: {
    totalWorkouts: number;
    totalMinutes: number;
    weightVolume: number;
  };
}

export function UserProfileModal({ userId, username, isOpen, onClose }: UserProfileModalProps) {
  const { data: userStats, isLoading } = useQuery<UserStats>({
    queryKey: [`/api/users/${userId}/stats`],
    enabled: isOpen && !!userId,
  });

  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const formatTime = (minutes: number): string => {
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
    }
    return `${minutes}m`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" data-testid="modal-user-profile">
        <DialogHeader>
          <DialogTitle className="text-center">User Profile</DialogTitle>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : userStats ? (
          <div className="space-y-6">
            {/* Profile Section */}
            <div className="flex flex-col items-center space-y-3">
              <div className="w-20 h-20 rounded-full overflow-hidden bg-secondary flex items-center justify-center">
                {userStats.user.profileImage ? (
                  <img 
                    src={getStoredProfileImageUrl(userStats.user.profileImage)}
                    alt={`${userStats.user.username}'s profile`}
                    className="w-full h-full object-cover"
                    data-testid="img-modal-profile"
                  />
                ) : (
                  <User className="w-10 h-10 text-primary-foreground" data-testid="icon-modal-default-profile" />
                )}
              </div>
              <h3 className="text-xl font-bold text-foreground" data-testid="text-modal-username">
                {userStats.user.username}
              </h3>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3">
              <Card className="bg-card card-shadow">
                <CardContent className="p-4 text-center">
                  <div className="flex flex-col items-center space-y-2">
                    <Dumbbell className="w-5 h-5 text-secondary" />
                    <div className="text-lg font-bold text-secondary" data-testid="text-modal-total-workouts">
                      {userStats.stats.totalWorkouts}
                    </div>
                    <div className="text-xs text-muted-foreground">Workouts</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card card-shadow">
                <CardContent className="p-4 text-center">
                  <div className="flex flex-col items-center space-y-2">
                    <Clock className="w-5 h-5 text-secondary" />
                    <div className="text-lg font-bold text-secondary" data-testid="text-modal-total-time">
                      {formatTime(userStats.stats.totalMinutes)}
                    </div>
                    <div className="text-xs text-muted-foreground">Time</div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card card-shadow">
                <CardContent className="p-4 text-center">
                  <div className="flex flex-col items-center space-y-2">
                    <TrendingUp className="w-5 h-5 text-secondary" />
                    <div className="text-lg font-bold text-secondary" data-testid="text-modal-weight-volume">
                      {formatNumber(userStats.stats.weightVolume)}
                    </div>
                    <div className="text-xs text-muted-foreground">lbs Vol</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Unable to load user profile</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
