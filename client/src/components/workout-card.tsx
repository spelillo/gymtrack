import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, LucideIcon } from "lucide-react";

interface WorkoutCardProps {
  icon: LucideIcon | string | (() => JSX.Element);
  name: string;
  description: string;
  iconColor: string;
  onClick: () => void;
  isSquare?: boolean;
}

export default function WorkoutCard({ icon, name, description, iconColor, onClick, isSquare = false }: WorkoutCardProps) {
  const isStringIcon = typeof icon === 'string';
  const isCustomIcon = typeof icon === 'function';
  
  if (isSquare) {
    // Square layout for grid
    return (
      <Card 
        className="workout-card bg-card cursor-pointer hover:bg-card/80 hover:shadow-[0_0_15px_rgba(6,182,212,0.2)] transition-all card-shadow h-full aspect-square"
        onClick={onClick}
      >
        <CardContent className="p-4 h-full flex flex-col items-center justify-center text-center">
          <div className={`w-16 h-16 ${iconColor} rounded-xl flex items-center justify-center mb-3`}>
            {isCustomIcon ? (
              <div className="w-8 h-8">{(icon as () => JSX.Element)()}</div>
            ) : isStringIcon ? (
              <span className="text-2xl">{icon as string}</span>
            ) : (
              (() => {
                const IconComponent = icon as LucideIcon;
                return <IconComponent className="w-8 h-8 text-white" />;
              })()
            )}
          </div>
          <h4 className="text-sm font-semibold text-foreground mb-1">{name}</h4>
          <p className="text-xs text-muted-foreground leading-tight">{description}</p>
        </CardContent>
      </Card>
    );
  }
  
  // Original horizontal layout
  return (
    <Card 
      className="workout-card bg-card cursor-pointer hover:bg-card/80 transition-colors card-shadow"
      onClick={onClick}
    >
      <CardContent className="p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className={`w-12 h-12 ${iconColor} rounded-xl flex items-center justify-center pl-[12px] pr-[12px]`}>
            {isCustomIcon ? (
              (icon as () => JSX.Element)()
            ) : isStringIcon ? (
              <span className="text-xl">{icon as string}</span>
            ) : (
              (() => {
                const IconComponent = icon as LucideIcon;
                return <IconComponent className="w-6 h-6 text-white" />;
              })()
            )}
          </div>
          <div>
            <h4 className="font-semibold text-foreground">{name}</h4>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        <ChevronRight className="w-6 h-6 text-muted-foreground" />
      </CardContent>
    </Card>
  );
}
