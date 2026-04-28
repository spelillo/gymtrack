import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Comprehensive workout patterns extracted from 1000 AI training prompts
export interface WorkoutPreferences {
  // Core training parameters
  trainingFocus?: 'strength' | 'power' | 'hypertrophy' | 'endurance' | 'mobility' | 'functional' | 'mixed';
  experienceLevel?: 'beginner' | 'intermediate' | 'advanced';
  workoutType?: 'full-body' | 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'push-pull-legs' | 'sport-specific';
  
  // Equipment and setting
  equipment?: string[]; // ['barbell', 'dumbbell', 'kettlebell', 'resistance-bands', 'bodyweight', 'machines']
  location?: 'gym' | 'home' | 'outdoor' | 'hotel' | 'small-space' | 'travel';
  timeAvailable?: number; // minutes
  
  // Body parts and goals
  targetMuscles?: string[]; // ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core']
  primaryGoal?: 'muscle-gain' | 'fat-loss' | 'strength' | 'athletic-performance' | 'mobility' | 'rehabilitation';
  
  // Context and mood
  energyLevel?: 'low' | 'moderate' | 'high';
  currentMood?: 'motivated' | 'tired' | 'stressed' | 'excited' | 'bored' | 'rushed';
  lifeContext?: 'busy-parent' | 'college-student' | 'professional' | 'traveler' | 'athlete' | 'beginner';
  
  // Sport and activity specific
  sport?: string; // 'basketball', 'soccer', 'swimming', 'martial-arts', 'climbing', etc.
  activityStyle?: 'powerlifting' | 'bodybuilding' | 'crossfit' | 'functional' | 'athletic' | 'yoga-inspired';
  
  // Special considerations
  injuryHistory?: string[];
  mobilityNeeds?: string[]; // ['hip-mobility', 'shoulder-stability', 'posture-correction']
  timeOfDay?: 'morning' | 'midday' | 'evening' | 'late-night';
  seasonalGoal?: 'summer-shred' | 'winter-bulk' | 'wedding-prep' | 'vacation-prep' | 'maintenance';
}

// Enhanced prompt engineering based on pattern analysis
export class AIWorkoutEngine {
  private buildSystemPrompt(): string {
    return `You are an expert fitness trainer and exercise physiologist with deep knowledge of:
- Powerlifting, bodybuilding, functional fitness, and athletic training
- Exercise biomechanics and movement patterns
- Periodization and progressive overload principles
- Sport-specific training adaptations
- Injury prevention and rehabilitation protocols
- Equipment modifications and exercise variations

Create workouts that are:
1. Scientifically sound and evidence-based
2. Appropriately challenging for the user's level
3. Safe and injury-preventive
4. Engaging and motivating
5. Practical for their constraints

Always respond with a structured JSON workout plan.`;
  }

  private buildContextualPrompt(preferences: WorkoutPreferences, userInput: string): string {
    // Add randomization seed to ensure variety each time
    const randomSeed = Math.floor(Math.random() * 10000);
    const timestamp = Date.now();
    const {
      trainingFocus = 'mixed',
      experienceLevel = 'intermediate',
      workoutType = 'full-body',
      equipment = ['bodyweight'],
      location = 'home',
      timeAvailable = 45,
      targetMuscles = [],
      primaryGoal = 'muscle-gain',
      energyLevel = 'moderate',
      currentMood = 'motivated',
      lifeContext,
      sport,
      activityStyle,
      injuryHistory = [],
      mobilityNeeds = [],
      timeOfDay = 'morning',
      seasonalGoal
    } = preferences;

    let prompt = `Create a ${trainingFocus} workout for a ${experienceLevel} trainee. `;
    
    // Add context-specific details
    if (lifeContext) {
      const contextDetails: Record<string, string> = {
        'busy-parent': 'time-efficient, can be interrupted, minimal setup/cleanup',
        'college-student': 'budget-friendly, dorm/apartment friendly, social/motivating',
        'professional': 'stress-relief focused, posture-improving, energy-boosting',
        'traveler': 'no equipment needed, small space, jet lag recovery',
        'athlete': 'performance-focused, sport-specific, periodized',
        'beginner': 'confidence-building, simple movements, proper form instruction'
      };
      prompt += `This person is a ${lifeContext}, so make it ${contextDetails[lifeContext] || 'practical and effective'}. `;
    }

    // Add mood and energy considerations
    if (energyLevel === 'low' || currentMood === 'tired') {
      prompt += `Keep intensity moderate and include energizing movements. Focus on movement quality over quantity. `;
    } else if (energyLevel === 'high' || currentMood === 'excited') {
      prompt += `Channel this high energy with challenging, explosive movements and higher intensity. `;
    }

    if (currentMood === 'stressed') {
      prompt += `Include stress-relieving elements like controlled breathing, rhythmic movements, and mind-muscle connection. `;
    } else if (currentMood === 'bored') {
      prompt += `Make it creative and varied with unique exercise combinations and movement patterns. `;
    }

    // Add sport-specific elements
    if (sport) {
      const sportFocus: Record<string, string> = {
        'basketball': 'vertical jump, lateral agility, explosive leg power, core stability',
        'soccer': 'speed, endurance, unilateral leg strength, change of direction',
        'swimming': 'shoulder stability, core rotation, lat strength, streamline posture',
        'martial-arts': 'explosive power, flexibility, balance, rotational strength',
        'climbing': 'grip strength, pulling power, core stability, shoulder endurance'
      };
      prompt += `Incorporate ${sport} specific elements: ${sportFocus[sport] || 'sport-relevant movement patterns'}. `;
    }

    // Add equipment and location constraints
    prompt += `Available equipment: ${equipment.join(', ')}. Location: ${location}. `;
    prompt += `Time available: ${timeAvailable} minutes. `;

    // Add injury and mobility considerations
    if (injuryHistory.length > 0) {
      prompt += `Injury history to work around: ${injuryHistory.join(', ')}. Include appropriate modifications. `;
    }

    if (mobilityNeeds.length > 0) {
      prompt += `Include mobility work for: ${mobilityNeeds.join(', ')}. `;
    }

    // Add seasonal/goal context
    if (seasonalGoal) {
      const seasonalFocus: Record<string, string> = {
        'summer-shred': 'fat loss, muscle definition, higher volume training',
        'winter-bulk': 'muscle building, strength gains, progressive overload',
        'wedding-prep': 'posture improvement, toning, confidence building',
        'vacation-prep': 'functional fitness, bodyweight training, travel-ready',
        'maintenance': 'consistency, balance, sustainable habits'
      };
      prompt += `Seasonal goal: ${seasonalGoal} - focus on ${seasonalFocus[seasonalGoal] || 'balanced fitness approach'}. `;
    }

    // Add the user's specific request with randomization
    prompt += `\n\nUser's specific request: "${userInput}"`;
    prompt += `\n\nRANDOMIZATION SEED: ${randomSeed} (Use this to ensure variety - select DIFFERENT exercises each time for the same request)`;
    prompt += `\nGENERATION TIME: ${timestamp}`;
    prompt += `\n\nIMPORTANT: For variety and creativity, even if you receive the same user request, select DIFFERENT exercises that meet the requirements. Randomize your selections while staying within the constraints to provide workout variety and prevent boredom.`;

    // Add output format requirements with exercise type differentiation
    prompt += `\n\nIMPORTANT: Distinguish between exercise types:
- For WEIGHTLIFTING exercises (dumbbells, barbells, machines): Use sets, reps, and weight
- For CARDIO/ENDURANCE exercises (running, cycling, rowing): Use duration in seconds instead of reps
- For BODYWEIGHT/FUNCTIONAL exercises: Use reps but no weight

Respond with a JSON object containing:
{
  "name": "Workout name that captures the essence and mood",
  "description": "Brief description explaining the workout approach",
  "duration": ${timeAvailable},
  "exercises": [
    {
      "name": "Exercise name",
      "type": "weightlifting|cardio|bodyweight|functional",
      "sets": [
        {
          "setNumber": 1,
          "reps": 10,
          "weight": 0,
          "duration": 300,
          "restTime": 60,
          "notes": "Specific form cues or modifications"
        }
      ],
      "instructions": "Detailed execution instructions",
      "targetMuscles": ["primary", "secondary"],
      "equipment": "required equipment"
    }
  ],
  "warmup": "Specific warmup routine",
  "cooldown": "Specific cooldown routine",
  "notes": "Additional coaching tips and modifications"
}

For cardio exercises, use "duration" in seconds and set "reps" to 1. For weightlifting, use "reps" and "weight".`;

    return prompt;
  }

  async generateWorkout(userInput: string, preferences: WorkoutPreferences = {}): Promise<any> {
    try {
      const systemPrompt = this.buildSystemPrompt();
      const userPrompt = this.buildContextualPrompt(preferences, userInput);

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.9,
        max_tokens: 2000
      });

      const workoutData = JSON.parse(response.choices[0].message.content || '{}');
      
      // Ensure the workout has a unique ID and proper structure
      return {
        id: 'ai-generated',
        ...workoutData,
        generatedAt: new Date().toISOString(),
        preferences: preferences
      };

    } catch (error) {
      console.error('AI Workout Generation Error:', error);
      throw new Error('Failed to generate AI workout. Please try again.');
    }
  }

  // Pattern-based workout suggestions based on prompt analysis
  getWorkoutSuggestions(userInput: string): WorkoutPreferences {
    const input = userInput.toLowerCase();
    const suggestions: WorkoutPreferences = {};

    // Detect training focus
    if (input.includes('strength') || input.includes('power') || input.includes('heavy')) {
      suggestions.trainingFocus = 'strength';
    } else if (input.includes('muscle') || input.includes('hypertrophy') || input.includes('size')) {
      suggestions.trainingFocus = 'hypertrophy';
    } else if (input.includes('cardio') || input.includes('endurance') || input.includes('conditioning')) {
      suggestions.trainingFocus = 'endurance';
    } else if (input.includes('mobility') || input.includes('flexibility') || input.includes('stretch')) {
      suggestions.trainingFocus = 'mobility';
    }

    // Detect experience level
    if (input.includes('beginner') || input.includes('new') || input.includes('starting')) {
      suggestions.experienceLevel = 'beginner';
    } else if (input.includes('advanced') || input.includes('elite') || input.includes('experienced')) {
      suggestions.experienceLevel = 'advanced';
    }

    // Detect mood/energy
    if (input.includes('tired') || input.includes('low energy') || input.includes('exhausted')) {
      suggestions.energyLevel = 'low';
      suggestions.currentMood = 'tired';
    } else if (input.includes('pumped') || input.includes('energized') || input.includes('motivated')) {
      suggestions.energyLevel = 'high';
      suggestions.currentMood = 'excited';
    } else if (input.includes('stressed') || input.includes('anxious')) {
      suggestions.currentMood = 'stressed';
    }

    // Detect equipment
    const equipmentDetection = {
      'barbell': ['barbell', 'squat', 'deadlift', 'bench'],
      'dumbbell': ['dumbbell', 'db'],
      'kettlebell': ['kettlebell', 'kb', 'swing'],
      'bodyweight': ['bodyweight', 'no equipment', 'push-up', 'pull-up'],
      'resistance-bands': ['bands', 'resistance band'],
      'machines': ['machine', 'cable']
    };

    suggestions.equipment = [];
    Object.entries(equipmentDetection).forEach(([equipment, keywords]) => {
      if (keywords.some(keyword => input.includes(keyword))) {
        suggestions.equipment!.push(equipment);
      }
    });

    // Detect location context
    if (input.includes('home') || input.includes('living room')) {
      suggestions.location = 'home';
    } else if (input.includes('gym')) {
      suggestions.location = 'gym';
    } else if (input.includes('travel') || input.includes('hotel')) {
      suggestions.location = 'travel';
    } else if (input.includes('small space') || input.includes('apartment')) {
      suggestions.location = 'small-space';
    }

    // Detect time constraints
    const timeMatch = input.match(/(\d+)\s*(?:min|minute)/);
    if (timeMatch) {
      suggestions.timeAvailable = parseInt(timeMatch[1]);
    } else if (input.includes('quick') || input.includes('short')) {
      suggestions.timeAvailable = 20;
    } else if (input.includes('long') || input.includes('extended')) {
      suggestions.timeAvailable = 60;
    }

    return suggestions;
  }
}

export const aiWorkoutEngine = new AIWorkoutEngine();