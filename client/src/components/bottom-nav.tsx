import { Button } from "@/components/ui/button";
import { Home, BarChart3, User, Users, Timer } from "lucide-react";
import { useLocation } from "wouter";

interface BottomNavProps {
  currentPage: string;
}

export default function BottomNav({ currentPage }: BottomNavProps) {
  const [, setLocation] = useLocation();

  const navItems = [
    { id: "home", label: "Home", icon: Home, path: "/app" },
    { id: "active-workout", label: "Workout", icon: Timer, path: "/active-workout" },
    { id: "friends", label: "Friends", icon: Users, path: "/friends" },
    { id: "progress", label: "Progress", icon: BarChart3, path: "/history" },
    { id: "profile", label: "Profile", icon: User, path: "/profile" },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-border bottom-nav-shadow">
      <div className="flex items-center justify-around py-2">
        {navItems.map((item) => {
          const isActive = currentPage === item.id;
          const Icon = item.icon;
          
          return (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              onClick={() => setLocation(item.path)}
              className={`flex flex-col items-center p-2 h-auto transition-all ${
                isActive 
                  ? "text-secondary shadow-[0_0_15px_rgba(74,222,128,0.3)]" 
                  : "text-muted-foreground hover:shadow-[0_0_10px_rgba(6,182,212,0.2)]"
              }`}
            >
              <Icon className="w-6 h-6" />
              <span className="text-xs mt-1 font-medium">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
