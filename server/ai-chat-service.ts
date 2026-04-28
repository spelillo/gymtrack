import OpenAI from "openai";
import { storage } from "./storage";

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ChatWorkoutRequest {
  userInput: string;
  userId?: string;
}

interface WorkoutExercise {
  exerciseId: string;
  name: string;
  type: string;
  sets: number;
  reps?: number;
  duration?: number;
  weight?: number;
  instructions?: string;
  targetMuscles?: string[];
  equipment?: string;
}

interface WorkoutPlan {
  id: string;
  name: string;
  description: string;
  category: string;
  exercises: WorkoutExercise[];
  estimatedDuration: number;
  difficulty: string;
  warmup?: string;
  cooldown?: string;
  notes?: string;
}

export async function generateChatWorkout(request: ChatWorkoutRequest): Promise<{
  response: string;
  workoutPlan?: WorkoutPlan;
}> {
  try {
    // Get available exercises from database
    const exercises = await storage.getExercises();
    
    // Create a focused system prompt for workout generation
    const systemPrompt = `You are an expert AI fitness coach and workout generator. Your role is to:

1. UNDERSTAND the user's fitness goals and requirements from their message
2. GENERATE a personalized workout plan based on their needs
3. RESPOND in a friendly, encouraging tone while staying focused on fitness

RULES:
- Always stay focused on fitness, workouts, and exercise-related topics
- If asked about non-fitness topics, politely redirect to workout generation
- Use the provided exercise database to create realistic workout plans
- Consider fitness level, time constraints, equipment availability, and goals
- Provide clear explanations for exercise selection and workout structure

EXERCISE DATABASE: You have access to ${exercises.length} exercises across weightlifting, cardio, and functional training categories.

RESPONSE FORMAT:
- Start with an encouraging response acknowledging their request
- Explain the workout plan you've created and why it fits their needs
- Include specific details about the workout structure
- End with motivational encouragement

WORKOUT PLAN: Generate a JSON workout plan that includes:
- name: Clear, descriptive workout name
- description: Brief explanation of the workout's purpose
- category: Type of workout (strength, cardio, functional, mixed)
- exercises: Array of selected exercises with sets, reps, and details
- estimatedDuration: Total workout time in minutes
- difficulty: beginner, intermediate, or advanced
- warmup: Optional warmup instructions
- cooldown: Optional cooldown instructions
- notes: Any additional tips or modifications`;

    // Add randomization seed to ensure variety each time
    const randomSeed = Math.floor(Math.random() * 10000);
    const timestamp = Date.now();
    
    const userPrompt = `User request: "${request.userInput}"

RANDOMIZATION SEED: ${randomSeed} (Use this to ensure variety - select DIFFERENT exercises each time for the same request)
GENERATION TIME: ${timestamp}

Available exercises (sample): ${exercises.slice(0, 50).map(ex => `${ex.name} (${ex.category})`).join(', ')}...

IMPORTANT: For variety and creativity, even if you receive the same user request, select DIFFERENT exercises from the available list that meet the requirements. Randomize your selections while staying within the constraints to provide workout variety.

Generate a personalized workout response and plan.`;

    // Generate response using OpenAI
    const completion = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userPrompt,
        },
      ],
      temperature: 0.9,
      max_tokens: 1500,
    });

    const aiResponse = completion.choices[0]?.message?.content || "";

    // Generate structured workout plan
    const workoutCompletion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a workout plan generator. Based on the user's request, create a structured workout plan in JSON format.

User request: "${request.userInput}"

Return ONLY a valid JSON object with this structure:
{
  "name": "Workout Name",
  "description": "Brief description",
  "category": "strength/cardio/functional/mixed",
  "exercises": [
    {
      "exerciseId": "unique-id",
      "name": "Exercise Name",
      "type": "weightlifting/cardio/functional",
      "sets": number,
      "reps": number (for strength) or null (for cardio),
      "duration": number in seconds (for cardio) or null,
      "weight": 0,
      "instructions": "How to perform",
      "targetMuscles": ["muscle1", "muscle2"],
      "equipment": "required equipment"
    }
  ],
  "estimatedDuration": number in minutes,
  "difficulty": "beginner/intermediate/advanced",
  "warmup": "Optional warmup instructions",
  "cooldown": "Optional cooldown instructions",
  "notes": "Additional tips"
}

Select from these available exercises: ${exercises.slice(0, 30).map(ex => ex.name).join(', ')}...`
        },
        {
          role: "user",
          content: request.userInput,
        },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    });

    let workoutPlan: WorkoutPlan | undefined;
    try {
      const workoutJson = workoutCompletion.choices[0]?.message?.content;
      if (workoutJson) {
        const parsedWorkout = JSON.parse(workoutJson);
        workoutPlan = {
          id: `ai-${Date.now()}`,
          ...parsedWorkout,
        };
      }
    } catch (parseError) {
      console.error("Error parsing workout JSON:", parseError);
      // Create a fallback workout plan
      workoutPlan = await createFallbackWorkout(request.userInput, exercises);
    }

    return {
      response: aiResponse,
      workoutPlan,
    };
  } catch (error: any) {
    console.error("AI Chat Workout Generation Error:", error);
    
    // Provide helpful fallback response
    const fallbackResponse = getFallbackResponse(request.userInput);
    const fallbackWorkout = await createFallbackWorkout(request.userInput, await storage.getExercises());
    
    return {
      response: fallbackResponse.response,
      workoutPlan: fallbackWorkout,
    };
  }
}

async function createFallbackWorkout(userInput: string, exercises: any[]): Promise<WorkoutPlan> {
  const input = userInput.toLowerCase();
  let selectedExercises: any[] = [];
  let workoutType = "mixed";
  let duration = 45;
  
  // Extract duration from user input
  const durationMatch = input.match(/(\d+)\s*(?:minute|min|hour|hr)/);
  if (durationMatch) {
    const parsedDuration = parseInt(durationMatch[1]);
    duration = parsedDuration > 5 ? parsedDuration : duration;
  }
  
  // Define muscle group mappings for better matching
  const muscleGroupKeywords = {
    legs: ["leg", "legs", "lower", "quad", "quads", "hamstring", "hamstrings", "glute", "glutes", "thigh", "calf", "calves"],
    chest: ["chest", "pec", "pecs", "pectoral", "push"],
    back: ["back", "lat", "lats", "pull", "row"],
    shoulders: ["shoulder", "shoulders", "delt", "delts", "deltoid"],
    arms: ["arm", "arms", "bicep", "biceps", "tricep", "triceps"],
    core: ["core", "ab", "abs", "abdominal", "plank"],
    cardio: ["cardio", "hiit", "fat loss", "endurance", "conditioning", "burn"]
  };
  
  // Smart exercise filtering based on user request - handle multiple muscle groups
  const requestedMuscleGroups: string[] = [];
  
  if (muscleGroupKeywords.legs.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('legs');
  }
  if (muscleGroupKeywords.chest.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('chest');
  }
  if (muscleGroupKeywords.back.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('back');
  }
  if (muscleGroupKeywords.shoulders.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('shoulders');
  }
  if (muscleGroupKeywords.arms.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('arms');
  }
  if (muscleGroupKeywords.core.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('core');
  }
  if (muscleGroupKeywords.cardio.some(keyword => input.includes(keyword))) {
    requestedMuscleGroups.push('cardio');
  }
  
  // Extract specific exercise count from user input
  const exerciseCountMatch = input.match(/(\d+)\s*(?:exercise|exercises|workout|workouts)/);
  let requestedExerciseCount = null;
  if (exerciseCountMatch) {
    requestedExerciseCount = parseInt(exerciseCountMatch[1]);
  }
  
  // Determine exercise count logic:
  // 1. If user specified a number, use that
  // 2. If multiple muscle groups detected, use 3 exercises per group
  // 3. If single muscle group detected, use 4 exercises  
  // 4. Otherwise, base on duration
  let maxExercises: number;
  let exercisesPerGroup: number;
  
  if (requestedExerciseCount && requestedExerciseCount > 0) {
    // User specified exact count
    maxExercises = requestedExerciseCount;
    exercisesPerGroup = requestedMuscleGroups.length > 0 ? Math.ceil(maxExercises / requestedMuscleGroups.length) : maxExercises;
  } else if (requestedMuscleGroups.length > 1) {
    // Multiple muscle groups: 3 exercises each
    exercisesPerGroup = 3;
    maxExercises = requestedMuscleGroups.length * 3;
  } else if (requestedMuscleGroups.length === 1) {
    // Single muscle group: 4 exercises
    exercisesPerGroup = 4;
    maxExercises = 4;
  } else {
    // No specific muscle groups detected, base on duration
    maxExercises = duration <= 20 ? 4 : duration <= 30 ? 6 : duration <= 45 ? 8 : 10;
    exercisesPerGroup = maxExercises;
  }
  
  console.log(`AI Workout Generation: Detected ${requestedMuscleGroups.length} muscle groups: [${requestedMuscleGroups.join(', ')}]`);
  console.log(`Exercise count: ${exercisesPerGroup} per group, ${maxExercises} total`);
  
  // Filter exercises based on requested muscle groups
  if (requestedMuscleGroups.length > 0) {
    selectedExercises = [];
    
    requestedMuscleGroups.forEach(group => {
      let groupExercises = [];
      
      if (group === 'legs') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const description = ex.instructions?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          
          return (
            muscles.some((m: string) => m.includes("glute") || m.includes("quad") || m.includes("hamstring") || m.includes("calf")) ||
            name.includes("squat") || name.includes("lunge") || name.includes("deadlift") ||
            name.includes("leg") || name.includes("calf") || name.includes("glute") ||
            description.includes("leg") || description.includes("squat") || description.includes("lunge")
          );
        });
      } else if (group === 'chest') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          return (
            muscles.some((m: string) => m.includes("chest") || m.includes("pec")) ||
            name.includes("press") || name.includes("push") || name.includes("chest") ||
            name.includes("fly") || name.includes("dip")
          );
        });
      } else if (group === 'back') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          return (
            muscles.some((m: string) => m.includes("back") || m.includes("lat")) ||
            name.includes("row") || name.includes("pull") || name.includes("lat") ||
            name.includes("back")
          );
        });
      } else if (group === 'shoulders') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          return (
            muscles.some((m: string) => m.includes("shoulder") || m.includes("delt")) ||
            name.includes("shoulder") || name.includes("press") || name.includes("raise") ||
            name.includes("lateral") || name.includes("overhead")
          );
        });
      } else if (group === 'arms') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          return (
            muscles.some((m: string) => m.includes("bicep") || m.includes("tricep") || m.includes("arm")) ||
            name.includes("curl") || name.includes("extension") || name.includes("tricep") ||
            name.includes("bicep") || name.includes("arm")
          );
        });
      } else if (group === 'core') {
        groupExercises = exercises.filter(ex => {
          const name = ex.name?.toLowerCase() || "";
          const muscles = (ex.muscleGroups || []).map((m: string) => m.toLowerCase());
          return (
            muscles.some((m: string) => m.includes("core") || m.includes("abdominal")) ||
            name.includes("plank") || name.includes("crunch") || name.includes("sit-up") ||
            name.includes("ab") || name.includes("core")
          );
        });
      } else if (group === 'cardio') {
        groupExercises = exercises.filter(ex => ex.category === "cardio");
      }
      
      // Add exercises from this group
      selectedExercises.push(...groupExercises.slice(0, exercisesPerGroup));
    });
    
    workoutType = requestedMuscleGroups.includes('cardio') ? "cardio" : "strength";

  } else {
    // Full body or mixed workout
    selectedExercises = exercises.filter(ex => ex.category === "weightlifting").slice(0, 8);
  }
  
  // Ensure we have exercises and limit count
  if (selectedExercises.length === 0) {
    selectedExercises = exercises.slice(0, maxExercises);
  } else if (selectedExercises.length > maxExercises) {
    selectedExercises = selectedExercises.slice(0, maxExercises);
  }

  // Create the workout plan structure for saving to database
  const workoutPlanData = {
    name: `Custom ${workoutType.charAt(0).toUpperCase() + workoutType.slice(1)} Workout`,
    description: `A personalized workout based on your request: "${userInput}"`,
    category: workoutType,
    exercises: selectedExercises.map(ex => ({
      exerciseId: ex.id,
      sets: ex.category === "cardio" ? 4 : 3,
      reps: ex.category === "cardio" ? 12 : 12, // Set 12 reps for cardio too for consistency
      weight: 0
    })),
    estimatedDuration: duration,
    difficulty: "intermediate"
  };

  // Save the workout plan to the database so it can be referenced by workout sessions
  const savedPlan = await storage.createWorkoutPlan(workoutPlanData);

  return {
    id: savedPlan.id,
    name: savedPlan.name,
    description: savedPlan.description || `A personalized workout based on your request: "${userInput}"`,
    category: savedPlan.category,
    exercises: selectedExercises.map(ex => ({
      exerciseId: ex.id,
      name: ex.name,
      type: ex.category,
      sets: ex.category === "cardio" ? 4 : 3,
      reps: ex.category === "cardio" ? undefined : 12,
      duration: ex.category === "cardio" ? 300 : undefined,
      weight: 0,
      instructions: ex.instructions || `Perform ${ex.name} with proper form`,
      targetMuscles: ex.muscleGroups || [],
      equipment: ex.equipment || "None"
    })),
    estimatedDuration: savedPlan.estimatedDuration || duration,
    difficulty: savedPlan.difficulty || "intermediate",
    warmup: "Start with 5-10 minutes of light cardio and dynamic stretching",
    cooldown: "End with 5-10 minutes of static stretching and deep breathing",
    notes: "Adjust weights and intensity based on your fitness level"
  };
}

function getFallbackResponse(userInput: string): { response: string } {
  const input = userInput.toLowerCase();
  
  // Extract duration if mentioned
  const durationMatch = input.match(/(\d+)\s*(?:minute|min)/);
  const duration = durationMatch ? `${durationMatch[1]}-minute` : "";
  
  // Generate confident, direct responses based on user input
  const muscleGroups = [];
  if (input.includes("leg") || input.includes("legs") || input.includes("lower") || input.includes("glute") || input.includes("quad") || input.includes("hamstring")) {
    muscleGroups.push("legs");
  }
  if (input.includes("chest") || input.includes("pec") || input.includes("pecs")) {
    muscleGroups.push("chest");
  }
  if (input.includes("back") || input.includes("lat") || input.includes("pull")) {
    muscleGroups.push("back");
  }
  if (input.includes("shoulder") || input.includes("shoulders") || input.includes("delt")) {
    muscleGroups.push("shoulders");
  }
  if (input.includes("arm") || input.includes("arms") || input.includes("bicep") || input.includes("tricep")) {
    muscleGroups.push("arms");
  }
  if (input.includes("core") || input.includes("ab") || input.includes("abs")) {
    muscleGroups.push("core");
  }
  if (input.includes("cardio") || input.includes("hiit") || input.includes("conditioning")) {
    muscleGroups.push("cardio");
  }
  
  if (muscleGroups.length > 0) {
    const muscleList = muscleGroups.join(" and ");
    return {
      response: `Here's a ${duration} workout that includes ${muscleList}. This routine targets the muscle groups you requested with exercises selected from our database.`
    };
  } else {
    return {
      response: `Here's a ${duration} workout that includes ${userInput}. This routine uses exercises selected specifically to match your request.`
    };
  }
}

// Helper function to validate workout plans
export function validateWorkoutPlan(plan: any): boolean {
  return (
    plan &&
    typeof plan.name === "string" &&
    typeof plan.category === "string" &&
    Array.isArray(plan.exercises) &&
    plan.exercises.length > 0 &&
    typeof plan.estimatedDuration === "number"
  );
}