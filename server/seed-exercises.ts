import { storage } from './storage';

// New exercises from updated CSV files
const exerciseData = {
  weightlifting: [
    // Push exercises
    { name: "Push-Ups", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Dumbbell Bench Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Barbell Bench Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Incline Dumbbell Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Machine Chest Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Cable Chest Flyes", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Pec Deck Machine (Chest Flyes)", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Incline Machine Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Low to High Cable Flyes", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    { name: "Single-Arm Cable Chest Press", category: "weightlifting", muscleGroups: ["Chest"], type: "Push" },
    
    { name: "Overhead Shoulder Press (DB or Barbell)", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Arnold Press", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Lateral Raises", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Seated Dumbbell Shoulder Press", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Front Raises", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Machine Shoulder Press", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Cable Lateral Raises", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Barbell Overhead Press", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Behind-the-Neck Press", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    { name: "Upright Rows", category: "weightlifting", muscleGroups: ["Shoulders"], type: "Push" },
    
    { name: "Dips (Bench or Machine)", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Close-Grip Push-Ups", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Overhead Tricep Extension (DB or Cable)", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Skull Crushers (EZ Bar or DB)", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Tricep Pushdowns", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Cable Kickbacks", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Close-Grip Bench Press", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Machine Tricep Extension", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Single-Arm Cable Pushdowns", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },
    { name: "Reverse Grip Tricep Pushdowns", category: "weightlifting", muscleGroups: ["Triceps"], type: "Push" },

    // Pull exercises
    { name: "Lat Pulldown", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Assisted Pull-Ups", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Dumbbell Rows", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Barbell Rows", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Seated Cable Row", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Inverted Rows", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Pull-Up (Unassisted)", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Cable Straight-Arm Pulldown", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "T-Bar Row", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Single-Arm Cable Row", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Machine Row (Hammer Strength)", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    { name: "Barbell Bent-Over Rows", category: "weightlifting", muscleGroups: ["Back"], type: "Pull" },
    
    { name: "Face Pulls", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Reverse Flyes", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Rear Delt Cable Flyes", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Incline Reverse Dumbbell Flyes", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Rear Delt Machine", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Standing Cable Reverse Flyes", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Seated Bent-Over Rear Delt Raise", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Prone Rear Delt Raise", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    { name: "Single-Arm Rear Delt Cable Pull", category: "weightlifting", muscleGroups: ["Rear Shoulders"], type: "Pull" },
    
    { name: "Hammer Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Barbell Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Preacher Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Concentration Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Incline DB Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Cable Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Machine Bicep Curl", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Zottman Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Spider Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },
    { name: "Drag Curls", category: "weightlifting", muscleGroups: ["Biceps"], type: "Pull" },

    // Leg exercises
    { name: "Bodyweight Squats", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Goblet Squats", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Barbell Back Squat", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Leg Press Machine", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Leg Extensions (Machine)", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Step-Ups", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Bulgarian Split Squat", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Front Squat", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Smith Machine Squat", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    { name: "Wall Sit", category: "weightlifting", muscleGroups: ["Quads"], type: "Legs" },
    
    { name: "Dumbbell Lunges", category: "weightlifting", muscleGroups: ["Hamstrings"], type: "Legs" },
    { name: "Walking Lunges", category: "weightlifting", muscleGroups: ["Hamstrings"], type: "Legs" },
    { name: "Romanian Deadlifts", category: "weightlifting", muscleGroups: ["Hamstrings"], type: "Legs" },
    { name: "Leg Curls (Machine)", category: "weightlifting", muscleGroups: ["Hamstrings"], type: "Legs" },
    { name: "Barbell Good Mornings", category: "weightlifting", muscleGroups: ["Hamstrings"], type: "Legs" }
  ],

  functional: [
    // Full Body
    { name: "Kettlebell Swings", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Burpees", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Battle Ropes", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Farmer's Carries", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Jump Squats", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Wall Balls", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Mountain Climbers", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Box Jumps", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Medicine Ball Slams", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Bodyweight Circuits", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Turkish Get-Up", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Renegade Rows", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Jump Rope (HIIT Rounds)", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Kettlebell Cleans & Press", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Man Makers", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Rowing Machine (Intervals)", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Battle Rope Alternating Waves", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Jumping Jacks (High Intensity)", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Thrusters (DB or Barbell)", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Sprawls", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Medicine Ball Chest Pass", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Jumping Lunges", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Overhead Squat", category: "functional", muscleGroups: ["Full Body"] },
    { name: "Ground-to-Overhead Plate Lift", category: "functional", muscleGroups: ["Full Body"] },

    // Core/Shoulders
    { name: "Bear Crawls", category: "functional", muscleGroups: ["Core", "Shoulders"] },
    { name: "Sled Push (if available)", category: "functional", muscleGroups: ["Core", "Shoulders"] },
    { name: "Plank to Pike", category: "functional", muscleGroups: ["Core", "Shoulders"] },
    { name: "Push-Up to Downward Dog", category: "functional", muscleGroups: ["Core", "Shoulders"] },
    { name: "Landmine Rainbow", category: "functional", muscleGroups: ["Core", "Shoulders"] },

    // Legs/Glutes
    { name: "Banded Lateral Walks", category: "functional", muscleGroups: ["Legs", "Glutes"] },
    { name: "Walking Kettlebell Lunge", category: "functional", muscleGroups: ["Legs", "Glutes"] },
    { name: "Step-Ups with Knee Drive", category: "functional", muscleGroups: ["Legs", "Glutes"] },
    { name: "Barbell Glute Bridge", category: "functional", muscleGroups: ["Legs", "Glutes"] },
    { name: "Sumo Deadlift High Pull", category: "functional", muscleGroups: ["Legs", "Glutes"] },

    // Back/Core
    { name: "Deadlifts (Moderate Weight)", category: "functional", muscleGroups: ["Back", "Core"] },
    { name: "Loaded Carries (Farmer's / Suitcase)", category: "functional", muscleGroups: ["Back", "Core"] },
    { name: "Superman Hold", category: "functional", muscleGroups: ["Back", "Core"] },
    { name: "Reverse Hyperextensions", category: "functional", muscleGroups: ["Back", "Core"] },
    { name: "Stability Ball Back Extension", category: "functional", muscleGroups: ["Back", "Core"] },

    // Legs/Core
    { name: "Walking Lunges (Loaded)", category: "functional", muscleGroups: ["Legs", "Core"] },
    { name: "Lateral Lunge", category: "functional", muscleGroups: ["Legs", "Core"] },
    { name: "Step-Up to Overhead Press", category: "functional", muscleGroups: ["Legs", "Core"] },
    { name: "Wall Sit with Overhead Reach", category: "functional", muscleGroups: ["Legs", "Core"] },
    { name: "Single-Leg Box Squat", category: "functional", muscleGroups: ["Legs", "Core"] },

    // Hamstrings/Glutes
    { name: "Single-Leg RDL", category: "functional", muscleGroups: ["Hamstrings", "Glutes"] },
    { name: "Kettlebell RDL", category: "functional", muscleGroups: ["Hamstrings", "Glutes"] },
    { name: "Glute-Ham Raise", category: "functional", muscleGroups: ["Hamstrings", "Glutes"] },
    { name: "Stability Ball Leg Curl", category: "functional", muscleGroups: ["Hamstrings", "Glutes"] },
    { name: "Reverse Lunge to Knee Drive", category: "functional", muscleGroups: ["Hamstrings", "Glutes"] },

    // Glutes/Quads
    { name: "Goblet Squat", category: "functional", muscleGroups: ["Glutes", "Quads"] },

    // Glutes/Core
    { name: "Front-Racked Kettlebell Lunge", category: "functional", muscleGroups: ["Glutes", "Core"] },
    { name: "Kettlebell Swing", category: "functional", muscleGroups: ["Glutes", "Core"] },
    { name: "Donkey Kicks", category: "functional", muscleGroups: ["Glutes", "Core"] },
    { name: "Single-Leg Hip Thrust", category: "functional", muscleGroups: ["Glutes", "Core"] },

    // Quads/Glutes
    { name: "Bulgarian Split Squat", category: "functional", muscleGroups: ["Quads", "Glutes"] },

    // Glutes/Hamstrings
    { name: "Barbell Hip Thrust", category: "functional", muscleGroups: ["Glutes", "Hamstrings"] },

    // Core
    { name: "Plank Pull-Through", category: "functional", muscleGroups: ["Core"] },
    { name: "Med Ball Slam", category: "functional", muscleGroups: ["Core"] },
    { name: "Med Ball Russian Twists", category: "functional", muscleGroups: ["Core"] },
    { name: "Hanging Knee Raises", category: "functional", muscleGroups: ["Core"] },
    { name: "Hanging Leg Raises", category: "functional", muscleGroups: ["Core"] },
    { name: "Dead Bug", category: "functional", muscleGroups: ["Core"] },
    { name: "Banded Dead Bug", category: "functional", muscleGroups: ["Core"] },
    { name: "Plank Shoulder Taps", category: "functional", muscleGroups: ["Core"] },
    { name: "Stir the Pot (on Stability Ball)", category: "functional", muscleGroups: ["Core"] },

    // Core/Obliques
    { name: "Rotational Landmine Twist", category: "functional", muscleGroups: ["Core", "Obliques"] },
    { name: "Cable Woodchoppers", category: "functional", muscleGroups: ["Core", "Obliques"] },
    { name: "Banded Rotational Press", category: "functional", muscleGroups: ["Core", "Obliques"] },
    { name: "Side Plank with Reach Under", category: "functional", muscleGroups: ["Core", "Obliques"] },

    // Shoulders/Core
    { name: "Landmine Press", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Half-Kneeling Overhead Press", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Push-Up to T", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Incline Push-Ups", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Wall Balls", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Renegade Row", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Single-Arm Overhead Carry", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "DB Lateral Raise to Front Raise", category: "functional", muscleGroups: ["Shoulders", "Core"] },
    { name: "Standing Arnold Press", category: "functional", muscleGroups: ["Shoulders", "Core"] },

    // Back/Biceps
    { name: "Single-Arm Dumbbell Row", category: "functional", muscleGroups: ["Back", "Biceps"] },
    { name: "Barbell Bent-Over Row", category: "functional", muscleGroups: ["Back", "Biceps"] },
    { name: "Seated Cable Row", category: "functional", muscleGroups: ["Back", "Biceps"] },

    // Back/Cardio
    { name: "Rowing Machine Intervals", category: "functional", muscleGroups: ["Back", "Cardio"] },

    // Cardio/Arms
    { name: "Jump Rope (HIIT Intervals)", category: "functional", muscleGroups: ["Cardio", "Arms"] }
  ]
};

export async function seedExercises() {
  console.log('Starting exercise database update...');
  
  try {
    // Add weightlifting exercises
    for (const exercise of exerciseData.weightlifting) {
      try {
        await storage.createExercise({
          name: exercise.name,
          category: exercise.category,
          muscleGroups: exercise.muscleGroups,
          equipment: "Varies", // Default equipment
          instructions: `Perform ${exercise.name} with proper form and control.`,
          userId: null // System exercise
        });
        console.log(`Added weightlifting exercise: ${exercise.name}`);
      } catch (error: any) {
        if (error.message?.includes('duplicate') || error.code === '23505') {
          console.log(`Exercise already exists: ${exercise.name}`);
        } else {
          console.error(`Error adding ${exercise.name}:`, error.message);
        }
      }
    }

    // Add functional exercises
    for (const exercise of exerciseData.functional) {
      try {
        await storage.createExercise({
          name: exercise.name,
          category: exercise.category,
          muscleGroups: exercise.muscleGroups,
          equipment: "Varies", // Default equipment
          instructions: `Perform ${exercise.name} with proper form and control.`,
          userId: null // System exercise
        });
        console.log(`Added functional exercise: ${exercise.name}`);
      } catch (error: any) {
        if (error.message?.includes('duplicate') || error.code === '23505') {
          console.log(`Exercise already exists: ${exercise.name}`);
        } else {
          console.error(`Error adding ${exercise.name}:`, error.message);
        }
      }
    }

    console.log('Exercise database update completed successfully!');
    
    // Get counts
    const allExercises = await storage.getExercises();
    const weightliftingCount = allExercises.filter(e => e.category === 'weightlifting').length;
    const functionalCount = allExercises.filter(e => e.category === 'functional').length;
    
    console.log(`Total exercises in database: ${allExercises.length}`);
    console.log(`Weightlifting exercises: ${weightliftingCount}`);
    console.log(`Functional exercises: ${functionalCount}`);
    
  } catch (error) {
    console.error('Error updating exercise database:', error);
    throw error;
  }
}

// Auto-run if this file is executed directly
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

if (process.argv[1] === __filename) {
  seedExercises().catch(console.error);
}