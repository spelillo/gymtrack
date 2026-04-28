import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, Bot, User, Loader2, Dumbbell, Calendar, Plus, X, ArrowLeft } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface ChatMessage {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  workoutPlan?: any;
}

export default function AiChat() {
  const [, setLocation] = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      type: 'assistant',
      content: "Hi! I'm your AI workout coach. Tell me what kind of workout you're looking for and I'll create a personalized plan for you. You can ask me things like:\n\n• 'I want a 30-minute upper body workout'\n• 'Give me a cardio routine for beginners'\n• 'I need a leg day workout with dumbbells'\n• 'Create a HIIT workout for fat loss'\n\nWhat would you like to work on today?",
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const generateWorkoutMutation = useMutation({
    mutationFn: async (userInput: string) => {
      const response = await apiRequest("POST", "/api/ai/chat-workout", { userInput });
      return response.json();
    },
    onSuccess: (data) => {
      const assistantMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: data.response,
        timestamp: new Date(),
        workoutPlan: data.workoutPlan
      };
      setMessages(prev => [...prev, assistantMessage]);
      setIsTyping(false);
    },
    onError: (error: any) => {
      console.error("AI Chat Error:", error);
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'assistant',
        content: "I'm having trouble generating your workout right now. Please try again, or let me know if you'd like me to suggest some popular workout options instead.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      setIsTyping(false);
      toast({
        title: "AI Chat Error",
        description: "Unable to generate workout. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || generateWorkoutMutation.isPending) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);
    generateWorkoutMutation.mutate(inputValue.trim());
    setInputValue("");
  };

  const addWorkoutToPlan = (workoutPlan: any) => {
    // Store workout in localStorage for now
    const savedWorkouts = JSON.parse(localStorage.getItem('savedWorkouts') || '[]');
    const workoutToSave = {
      ...workoutPlan,
      id: Date.now().toString(),
      savedAt: new Date().toISOString()
    };
    savedWorkouts.push(workoutToSave);
    localStorage.setItem('savedWorkouts', JSON.stringify(savedWorkouts));
    
    toast({
      title: "Workout Saved",
      description: "Your AI-generated workout has been saved to your plans.",
    });
  };

  const startWorkout = (workoutPlan: any) => {
    // Navigate to workout preview with the AI-generated plan (same as AI workout generator)
    const planQuery = encodeURIComponent(JSON.stringify(workoutPlan));
    setLocation(`/workout/preview?plan=${planQuery}`);
    
    toast({
      title: "Opening Workout",
      description: `Starting "${workoutPlan.name}" with ${workoutPlan.exercises?.length || 0} exercises`,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-6 max-w-4xl">
        <Card className="h-[calc(100vh-8rem)]">
          <CardHeader className="border-b">
            <CardTitle className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation('/app')}
                className="p-1 h-auto"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <Bot className="w-6 h-6 text-primary" />
              AI Workout Coach
              <span className="text-sm font-normal text-muted-foreground ml-auto">
                Powered by OpenAI
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation('/app')}
                className="p-1 h-auto"
              >
                <X className="w-5 h-5" />
              </Button>
            </CardTitle>
          </CardHeader>
          
          <CardContent className="p-0 h-[calc(100%-5rem)] flex flex-col">
            {/* Messages Area */}
            <ScrollArea ref={scrollAreaRef} className="flex-1 p-4">
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex items-start gap-3 ${
                      message.type === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {message.type === 'assistant' && (
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="bg-primary text-primary-foreground">
                          <Bot className="w-4 h-4" />
                        </AvatarFallback>
                      </Avatar>
                    )}
                    
                    <div
                      className={`max-w-[80%] rounded-lg p-3 ${
                        message.type === 'user'
                          ? 'bg-primary text-primary-foreground ml-auto'
                          : 'bg-muted'
                      }`}
                    >
                      <div className="whitespace-pre-wrap text-sm">
                        {message.content}
                      </div>
                      
                      {message.workoutPlan && (
                        <div className="mt-3 p-3 bg-background rounded border space-y-3">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <Dumbbell className="w-4 h-4" />
                            {message.workoutPlan.name}
                          </div>
                          
                          <div className="text-xs text-muted-foreground">
                            {message.workoutPlan.exercises?.length || 0} exercises • 
                            {message.workoutPlan.estimatedDuration || 45} minutes
                          </div>
                          
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => startWorkout(message.workoutPlan)}
                              className="flex items-center gap-1"
                            >
                              <Calendar className="w-3 h-3" />
                              Start Now
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => addWorkoutToPlan(message.workoutPlan)}
                              className="flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" />
                              Save Plan
                            </Button>
                          </div>
                        </div>
                      )}
                      
                      <div className="text-xs text-muted-foreground mt-2">
                        {message.timestamp.toLocaleTimeString()}
                      </div>
                    </div>
                    
                    {message.type === 'user' && (
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="bg-accent text-accent-foreground">
                          <User className="w-4 h-4" />
                        </AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                ))}
                
                {isTyping && (
                  <div className="flex items-start gap-3">
                    <Avatar className="w-8 h-8">
                      <AvatarFallback className="bg-primary text-primary-foreground">
                        <Bot className="w-4 h-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="bg-muted rounded-lg p-3">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating your workout...
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
            
            {/* Input Area */}
            <div className="border-t p-4">
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Describe the workout you want..."
                  disabled={generateWorkoutMutation.isPending}
                  className="flex-1"
                />
                <Button
                  type="submit"
                  disabled={!inputValue.trim() || generateWorkoutMutation.isPending}
                  size="icon"
                >
                  {generateWorkoutMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </form>
              
              <div className="mt-2 text-xs text-muted-foreground">
                Try: "Upper body strength workout" or "20-minute cardio for beginners"
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}