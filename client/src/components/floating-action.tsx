import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import type { WorkoutPlan } from "@shared/schema";

export default function FloatingAction() {
  const [isOpen, setIsOpen] = useState(false);
  const [, setLocation] = useLocation();

  const { data: workoutPlans = [] } = useQuery<WorkoutPlan[]>({
    queryKey: ["/api/workout-plans"],
  });

  const handleQuickStart = (planId: string) => {
    setIsOpen(false);
    setLocation(`/workout/new?planId=${planId}`);
  };

  return (
    <>
      

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Quick Start Workout</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {workoutPlans.slice(0, 5).map((plan) => (
              <div
                key={plan.id}
                className="bg-background rounded-lg p-3 cursor-pointer hover:bg-muted transition-colors"
                onClick={() => handleQuickStart(plan.id)}
              >
                <h4 className="font-semibold text-foreground text-sm">{plan.name}</h4>
                <p className="text-xs text-muted-foreground">
                  {plan.exercises.length} exercises • {plan.estimatedDuration} min
                </p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
