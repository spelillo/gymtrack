import OpenAI from "openai";
import type { Exercise } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface WorkoutRequest {
  userInput: string;
  availableExercises: Exercise[];
}

export interface GeneratedWorkout {
  name: string;
  description: string;
  category: string;
  exercises: {
    exerciseId: string;
    sets: number;
    reps: number;
    weight?: number;
  }[];
  estimatedDuration: number;
  difficulty: string;
}

export async function generateWorkout(request: WorkoutRequest): Promise<GeneratedWorkout> {
  const { userInput, availableExercises } = request;

  // Create a structured prompt with available exercises
  const exerciseList = availableExercises.map(ex => 
    `- ${ex.name} (${ex.category}, targets: ${ex.muscleGroups.join(', ')}, equipment: ${ex.equipment || 'none'})`
  ).join('\n');

  // Add randomization seed to ensure variety each time
  const randomSeed = Math.floor(Math.random() * 10000);
  const timestamp = Date.now();
  
  const prompt = `You are a professional fitness trainer creating a personalized workout plan. Based on the user's request and available exercises, generate a complete workout plan.

USER REQUEST: "${userInput}"

RANDOMIZATION SEED: ${randomSeed} (Use this to ensure variety - select DIFFERENT exercises each time for the same request)
GENERATION TIME: ${timestamp}

AVAILABLE EXERCISES:
${exerciseList}

IMPORTANT: For variety and creativity, even if you receive the same user request, select DIFFERENT exercises from the available list that meet the requirements. Randomize your selections while staying within the constraints.

Please generate a workout plan in the following JSON format:
{
  "name": "Workout Name",
  "description": "Brief description of the workout",
  "category": "weightlifting/cardio/functional",
  "exercises": [
    {
      "exerciseId": "exact ID from available exercises",
      "sets": number,
      "reps": number,
      "weight": number (optional, use appropriate starting weight: barbell=45, dumbbells=25, machines=35, bodyweight=0)
    }
  ],
  "estimatedDuration": number in minutes,
  "difficulty": "beginner/intermediate/advanced"
}

Guidelines:
- Only use exercises from the provided list
- Match muscle groups and equipment to user's request
- Provide appropriate sets, reps, and weights based on difficulty
- Consider workout duration requested
- Balance exercises for effective training
- Use proper exercise progression and muscle group targeting
- VARIETY: Select different exercises each time to provide workout variety and prevent boredom
- RANDOMIZE: Even with similar requests, choose different valid exercises from the available options`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional fitness trainer. Always respond with valid JSON that matches the exact format requested."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.9,
      max_tokens: 2000
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Validate the response has required fields
    if (!result.name || !result.exercises || !Array.isArray(result.exercises)) {
      throw new Error("Invalid workout plan generated");
    }

    // Ensure all exercise IDs exist in available exercises
    const validExerciseIds = new Set(availableExercises.map(ex => ex.id));
    result.exercises = result.exercises.filter((ex: any) => 
      validExerciseIds.has(ex.exerciseId)
    );

    if (result.exercises.length === 0) {
      throw new Error("No valid exercises found for the requested workout");
    }

    return result as GeneratedWorkout;
  } catch (error) {
    console.error("AI workout generation error:", error);
    throw new Error("Failed to generate workout plan. Please try again with a different request.");
  }
}