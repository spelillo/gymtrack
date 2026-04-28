import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { User, Edit, Ruler, Weight, Calendar } from "lucide-react";
import type { User as UserType } from "@shared/schema";

interface BiometricsPanelProps {
  userId: string;
}

export default function BiometricsPanel({ userId }: BiometricsPanelProps) {
  const [showEditModal, setShowEditModal] = useState(false);
  const { toast } = useToast();

  // Calculate age from date of birth
  const calculateAge = (dateOfBirth: string): number => {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  };

  // Fetch user data
  const { data: user, error: userError } = useQuery<UserType>({
    queryKey: ["/api/users", userId],
    queryFn: async () => {
      console.log("Fetching user data for userId:", userId);
      const response = await fetch(`/api/users/${userId}`);
      console.log("User API response status:", response.status);
      if (!response.ok) {
        throw new Error(`Failed to fetch user: ${response.status}`);
      }
      const userData = await response.json();
      console.log("User API response data:", userData);
      return userData;
    },
    enabled: !!userId,
    refetchOnWindowFocus: false,
  });

  // Update biometrics mutation
  const updateBiometricsMutation = useMutation({
    mutationFn: (biometricsData: any) => 
      apiRequest("PATCH", `/api/users/${userId}/biometrics`, biometricsData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", userId] });
      setShowEditModal(false);
      toast({ title: "Biometrics updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update biometrics", variant: "destructive" });
    }
  });

  const handleSubmitBiometrics = (formData: FormData) => {
    const heightInches = formData.get("height") ? parseInt(formData.get("height") as string) : null;
    const heightCm = heightInches ? Math.round(heightInches * 2.54) : null;

    // Use directly entered age from form
    const enteredAge = formData.get("age") ? parseInt(formData.get("age") as string) : null;

    const biometricsData = {
      sex: formData.get("sex") as string || null,
      height: heightCm, // Store as cm in database
      weight: formData.get("weight") ? parseFloat(formData.get("weight") as string) : null,
      age: enteredAge, // Use directly entered age
    };

    console.log("Submitting biometrics data:", biometricsData);
    console.log("Using userId:", userId);
    updateBiometricsMutation.mutate(biometricsData);
  };

  const getBMI = () => {
    if (user?.height && user?.weight) {
      const heightInM = user.height / 100; // Convert cm to m
      const weightInKg = user.weight * 0.453592; // Convert lbs to kg
      return (weightInKg / (heightInM * heightInM)).toFixed(1);
    }
    return null;
  };

  const getBMICategory = (bmi: number) => {
    if (bmi < 18.5) return { category: "Underweight", color: "text-blue-600" };
    if (bmi < 25) return { category: "Normal", color: "text-green-600" };
    if (bmi < 30) return { category: "Overweight", color: "text-yellow-600" };
    return { category: "Obese", color: "text-red-600" };
  };

  const hasAnyBiometrics = user?.sex || user?.height || user?.weight || user?.age;
  
  console.log("BiometricsPanel - user data:", user);
  console.log("BiometricsPanel - hasAnyBiometrics:", hasAnyBiometrics);
  const bmi = getBMI();
  const bmiInfo = bmi ? getBMICategory(parseFloat(bmi)) : null;

  // Debug logging
  console.log("BiometricsPanel - user data:", user);
  console.log("BiometricsPanel - hasAnyBiometrics:", hasAnyBiometrics);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-foreground">Your Biometrics</h3>
        <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Edit className="w-4 h-4 mr-2" />
              {hasAnyBiometrics ? "Update" : "Add"} Info
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update Biometric Information</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              handleSubmitBiometrics(formData);
            }} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sex">Sex</Label>
                  <Select name="sex" defaultValue={user?.sex || ""}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select sex" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Male</SelectItem>
                      <SelectItem value="F">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="age">Age</Label>
                  <Input 
                    id="age" 
                    name="age" 
                    type="number" 
                    placeholder="25"
                    defaultValue={user?.age?.toString() || ""}
                    min="13"
                    max="120"
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    Enter your current age in years
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="height">Height (inches)</Label>
                  <Input 
                    id="height" 
                    name="height" 
                    type="number" 
                    placeholder="70"
                    defaultValue={user?.height ? Math.round(user.height / 2.54).toString() : ""}
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    {user?.height && `(${user.height} cm)`}
                  </div>
                </div>
                <div>
                  <Label htmlFor="weight">Weight (lbs)</Label>
                  <Input 
                    id="weight" 
                    name="weight" 
                    type="number" 
                    step="0.1"
                    placeholder="150.0"
                    defaultValue={user?.weight?.toString() || ""}
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    {user?.weight && `(${(user.weight * 0.453592).toFixed(1)} kg)`}
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateBiometricsMutation.isPending}>
                  Update Biometrics
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {!hasAnyBiometrics ? (
        <Card className="bg-card card-shadow">
          <CardContent className="p-6 text-center">
            <User className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h4 className="text-lg font-medium mb-2">Add Your Information</h4>
            <p className="text-muted-foreground mb-4">
              Add your biometric data to get more accurate workout recommendations and better progress tracking.
            </p>
            <Button onClick={() => setShowEditModal(true)}>
              <Edit className="w-4 h-4 mr-2" />
              Add Biometric Info
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <Card className="bg-card card-shadow">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <User className="w-8 h-8 text-primary" />
                <div>
                  <div className="text-sm text-muted-foreground">Profile</div>
                  <div className="font-medium">
                    {user?.sex === 'M' ? 'Male' : user?.sex === 'F' ? 'Female' : 'Not set'}
                    {user?.age && `, ${user.age} years`}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card card-shadow">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <Ruler className="w-8 h-8 text-blue-500" />
                <div>
                  <div className="text-sm text-muted-foreground">Height</div>
                  <div className="font-medium">
                    {user?.height ? `${Math.round(user.height / 2.54)}" (${user.height} cm)` : 'Not set'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card card-shadow">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <Weight className="w-8 h-8 text-green-500" />
                <div>
                  <div className="text-sm text-muted-foreground">Weight</div>
                  <div className="font-medium">
                    {user?.weight ? `${user.weight} lbs (${(user.weight * 0.453592).toFixed(1)} kg)` : 'Not set'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>


        </div>
      )}
    </div>
  );
}