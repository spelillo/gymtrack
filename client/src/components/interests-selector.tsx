import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AVAILABLE_INTERESTS, type UserInterest } from "@shared/schema";

interface InterestsSelectorProps {
  selectedInterests: string[];
  onInterestsChange: (interests: string[]) => void;
  title?: string;
  description?: string;
}

export default function InterestsSelector({
  selectedInterests,
  onInterestsChange,
  title = "Select Your Interests",
  description = "Choose topics that match your fitness goals and interests"
}: InterestsSelectorProps) {
  const handleInterestToggle = (interest: string) => {
    const updatedInterests = selectedInterests.includes(interest)
      ? selectedInterests.filter(i => i !== interest)
      : [...selectedInterests, interest];
    onInterestsChange(updatedInterests);
  };

  const getInterestIcon = (interest: UserInterest) => {
    switch (interest) {
      case "Running": return "🏃";
      case "Extreme Lifting": return "💪";
      case "Dieting Goals": return "🥗";
      case "Getting Started": return "⭐";
      case "Athletes": return "🏆";
      case "Recovery": return "🧘";
      default: return "💯";
    }
  };

  const getInterestDescription = (interest: UserInterest) => {
    switch (interest) {
      case "Running": return "Distance running, marathons, sprints";
      case "Extreme Lifting": return "Powerlifting, strongman, heavy compound lifts";
      case "Dieting Goals": return "Weight loss, nutrition, meal planning";
      case "Getting Started": return "Beginner-friendly workouts and tips";
      case "Athletes": return "Sport-specific training, performance";
      case "Recovery": return "Rest days, stretching, injury prevention";
      default: return "Fitness enthusiast content";
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-center">{title}</CardTitle>
        {description && (
          <p className="text-center text-muted-foreground text-sm">{description}</p>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {AVAILABLE_INTERESTS.map((interest) => (
            <div
              key={interest}
              className={`
                border rounded-lg p-3 cursor-pointer transition-all duration-200
                ${selectedInterests.includes(interest)
                  ? 'border-primary bg-primary/10 shadow-sm'
                  : 'border-border hover:border-primary/50 hover:bg-accent/50'
                }
              `}
              onClick={() => handleInterestToggle(interest)}
            >
              <div className="flex items-start space-x-3">
                <Checkbox
                  id={`interest-${interest}`}
                  checked={selectedInterests.includes(interest)}
                  onChange={() => handleInterestToggle(interest)}
                  className="mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg">{getInterestIcon(interest)}</span>
                    <label
                      htmlFor={`interest-${interest}`}
                      className="font-medium text-foreground cursor-pointer"
                    >
                      {interest}
                    </label>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1 leading-tight">
                    {getInterestDescription(interest)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {selectedInterests.length > 0 && (
          <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/20">
            <p className="text-sm text-foreground">
              <strong>{selectedInterests.length}</strong> interest{selectedInterests.length === 1 ? '' : 's'} selected
            </p>
            <div className="flex flex-wrap gap-1 mt-2">
              {selectedInterests.map((interest) => (
                <span
                  key={interest}
                  className="inline-flex items-center px-2 py-1 bg-primary/10 text-primary text-xs rounded-full"
                >
                  {getInterestIcon(interest as UserInterest)} {interest}
                </span>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}