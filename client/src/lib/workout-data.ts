export const exerciseDatabase = [
  {
    id: "1",
    name: "Bench Press",
    category: "weightlifting",
    muscleGroups: ["chest", "triceps", "shoulders"],
    instructions: "Lie on bench, lower bar to chest, press up",
    equipment: "barbell"
  },
  {
    id: "2", 
    name: "Squats",
    category: "weightlifting",
    muscleGroups: ["quadriceps", "glutes", "hamstrings"],
    instructions: "Lower body until thighs parallel to floor, return to standing",
    equipment: "barbell"
  },
  {
    id: "3",
    name: "Deadlift",
    category: "weightlifting", 
    muscleGroups: ["hamstrings", "glutes", "back"],
    instructions: "Lift bar from floor to hip level, lower with control",
    equipment: "barbell"
  },
  {
    id: "4",
    name: "Running",
    category: "cardio",
    muscleGroups: ["legs", "cardiovascular"],
    instructions: "Maintain steady pace for desired duration",
    equipment: "none"
  },
  {
    id: "5",
    name: "Burpees",
    category: "functional",
    muscleGroups: ["full body", "cardiovascular"],
    instructions: "Drop to push-up position, jump back up with arms overhead",
    equipment: "none"
  }
];

export const workoutPlans = [
  {
    id: "1",
    name: "Push Day - Chest Focus",
    description: "Upper body pushing exercises focusing on chest development",
    category: "weightlifting",
    exercises: [
      { exerciseId: "1", sets: 4, reps: 8, weight: 135 },
    ],
    estimatedDuration: 60,
    difficulty: "intermediate"
  },
  {
    id: "2",
    name: "Full Body Strength",
    description: "Complete workout targeting all major muscle groups",
    category: "weightlifting",
    exercises: [
      { exerciseId: "2", sets: 3, reps: 10, weight: 185 },
      { exerciseId: "3", sets: 3, reps: 8, weight: 225 },
      { exerciseId: "1", sets: 3, reps: 10, weight: 135 }
    ],
    estimatedDuration: 75,
    difficulty: "advanced"
  },
  {
    id: "3",
    name: "HIIT Cardio",
    description: "High intensity interval training for cardiovascular fitness",
    category: "cardio",
    exercises: [
      { exerciseId: "5", sets: 5, reps: 10 },
      { exerciseId: "4", sets: 1, reps: 1 }
    ],
    estimatedDuration: 25,
    difficulty: "intermediate"
  }
];
