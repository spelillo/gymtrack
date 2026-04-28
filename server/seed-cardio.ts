import { storage } from './storage';

// Cardio exercises from CSV file
const cardioExercises = [
  // Endurance

  { name: "Cycling (Indoor or Road)", category: "cardio", muscleGroups: ["Legs", "Cardio"], type: "Endurance" },
  { name: "Rowing Machine (Steady Pace)", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },
  { name: "Elliptical Trainer", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },

  { name: "Swimming (Freestyle or Laps)", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },
  { name: "Jump Rope (Sustained Rounds)", category: "cardio", muscleGroups: ["Core", "Cardio"], type: "Endurance" },
  { name: "Stair Climber (Moderate Pace)", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },
  { name: "Shadow Boxing (Timed Rounds)", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },

  { name: "Low-Impact Aerobics", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },
  { name: "Cardio Kickboxing (Steady Pace)", category: "cardio", muscleGroups: ["Full Body"], type: "Endurance" },

  // Speed
  { name: "Sled Sprints", category: "cardio", muscleGroups: ["Legs", "Power"], type: "Speed" },

  { name: "Assault Bike Sprints", category: "cardio", muscleGroups: ["Full Body"], type: "Speed" },
  { name: "High Knee Sprints (on the spot)", category: "cardio", muscleGroups: ["Core", "Legs"], type: "Speed" },
  { name: "Jump Rope (Sprint Intervals)", category: "cardio", muscleGroups: ["Full Body"], type: "Speed" },
  { name: "Resistance Band Sprints", category: "cardio", muscleGroups: ["Legs", "Glutes"], type: "Speed" },
  { name: "Stair Sprints", category: "cardio", muscleGroups: ["Legs"], type: "Speed" },
  { name: "Downhill Sprints", category: "cardio", muscleGroups: ["Legs"], type: "Speed" },
  { name: "Rowing Machine Sprints", category: "cardio", muscleGroups: ["Full Body"], type: "Speed" },
  { name: "Curve Treadmill Sprints", category: "cardio", muscleGroups: ["Legs"], type: "Speed" },

  // Quickness
  { name: "Line Hops (Front/Back or Side-to-Side)", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },
  { name: "Jump Rope Speed Drills", category: "cardio", muscleGroups: ["Legs", "Arms"], type: "Quickness" },
  { name: "Fast Feet in Place", category: "cardio", muscleGroups: ["Core", "Legs"], type: "Quickness" },
  { name: "Mini-Hurdle Steps", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },
  { name: "Toe Taps (on low platform)", category: "cardio", muscleGroups: ["Core"], type: "Quickness" },
  { name: "Dot Drill Variations", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },
  { name: "Quick Step-Ups", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },
  { name: "Plank Shoulder Taps (Fast Tempo)", category: "cardio", muscleGroups: ["Core"], type: "Quickness" },
  { name: "Speed Skaters", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },
  { name: "Reactive Cone Taps", category: "cardio", muscleGroups: ["Legs"], type: "Quickness" },

  // Agility
  { name: "Agility Ladder (Various Patterns)", category: "cardio", muscleGroups: ["Legs", "Core"], type: "Agility" },
  { name: "Side Shuffle Cone Drills", category: "cardio", muscleGroups: ["Legs", "Core"], type: "Agility" },
  { name: "Cone Shuttle Drills", category: "cardio", muscleGroups: ["Full Body"], type: "Agility" },
  { name: "Pro Agility Drill (5-10-5)", category: "cardio", muscleGroups: ["Legs"], type: "Agility" },
  { name: "Dot Drills", category: "cardio", muscleGroups: ["Full Body"], type: "Agility" },
  { name: "Hexagon Drill", category: "cardio", muscleGroups: ["Legs"], type: "Agility" },
  { name: "Lateral Hurdle Shuffle", category: "cardio", muscleGroups: ["Legs", "Core"], type: "Agility" },
  { name: "Mirror Drill (Partner or AI)", category: "cardio", muscleGroups: ["Full Body"], type: "Agility" },
  { name: "Reactive Ball Drop Drill", category: "cardio", muscleGroups: ["Legs"], type: "Agility" },
  { name: "Figure 8 Cone Runs", category: "cardio", muscleGroups: ["Legs", "Core"], type: "Agility" },

  // HIIT
  { name: "Battle Rope Slams (Timed Intervals)", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },
  { name: "Burpees", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },
  { name: "Squat Jumps", category: "cardio", muscleGroups: ["Legs", "Cardio"], type: "HIIT" },
  { name: "Mountain Climbers", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },
  { name: "Bike or Rower (30s sprint / 90s rest)", category: "cardio", muscleGroups: ["Cardio", "Core"], type: "HIIT" },
  { name: "Jump Lunges", category: "cardio", muscleGroups: ["Legs"], type: "HIIT" },
  { name: "Jumping Jacks (Tabata Style)", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },
  { name: "Plank Jacks", category: "cardio", muscleGroups: ["Core"], type: "HIIT" },
  { name: "High Knees (Timed Intervals)", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },
  { name: "Push-Up to Jump Combo", category: "cardio", muscleGroups: ["Full Body"], type: "HIIT" },

  // Plyometrics
  { name: "Box Jumps", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Bounding (Long Jumps)", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Hurdle Hops", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Depth Jumps", category: "cardio", muscleGroups: ["Legs", "Glutes"], type: "Plyometrics" },
  { name: "Skater Jumps", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Split Squat Jumps", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Jump Tucks", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Single-Leg Box Jumps", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Vertical Jumps", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },
  { name: "Jumping Lunges", category: "cardio", muscleGroups: ["Legs"], type: "Plyometrics" },

  // Mobility/Recovery
  { name: "Dynamic Stretch Flow", category: "cardio", muscleGroups: ["Full Body"], type: "Mobility/Recovery" },
  { name: "Walking Lunges with Reach", category: "cardio", muscleGroups: ["Legs"], type: "Mobility/Recovery" },
  { name: "Crawling Patterns", category: "cardio", muscleGroups: ["Full Body"], type: "Mobility/Recovery" },
  { name: "Standing Cardio Flow (low-impact)", category: "cardio", muscleGroups: ["Core", "Yoga"], type: "Mobility/Recovery" },
  { name: "Foam Rolling (Full Sequence)", category: "cardio", muscleGroups: ["Full Body"], type: "Mobility/Recovery" },
  { name: "Worlds Greatest Stretch", category: "cardio", muscleGroups: ["Legs"], type: "Mobility/Recovery" },
  { name: "Cat-Cow Flow", category: "cardio", muscleGroups: ["Core", "Yoga"], type: "Mobility/Recovery" },
  { name: "90/90 Hip Stretch", category: "cardio", muscleGroups: ["Full Body"], type: "Mobility/Recovery" },
  { name: "Leg Swings (Front/Side)", category: "cardio", muscleGroups: ["Legs"], type: "Mobility/Recovery" },
  { name: "Yoga Sun Salutations", category: "cardio", muscleGroups: ["Core"], type: "Mobility/Recovery" }
];

export async function seedCardioExercises() {
  console.log('Starting cardio exercise database update...');
  
  try {
    for (const exercise of cardioExercises) {
      try {
        await storage.createExercise({
          name: exercise.name,
          category: exercise.category,
          muscleGroups: exercise.muscleGroups,
          equipment: "Varies", // Default equipment
          instructions: `Perform ${exercise.name} with proper form and intensity.`,
          userId: null // System exercise
        });
        console.log(`Added cardio exercise: ${exercise.name}`);
      } catch (error: any) {
        if (error.message?.includes('duplicate') || error.code === '23505') {
          console.log(`Exercise already exists: ${exercise.name}`);
        } else {
          console.error(`Error adding ${exercise.name}:`, error.message);
        }
      }
    }

    console.log('Cardio exercise database update completed successfully!');
    
    // Get counts
    const allExercises = await storage.getExercises();
    const cardioCount = allExercises.filter(e => e.category === 'cardio').length;
    
    console.log(`Total cardio exercises in database: ${cardioCount}`);
    console.log(`Total exercises in database: ${allExercises.length}`);
    
  } catch (error) {
    console.error('Error updating cardio exercise database:', error);
    throw error;
  }
}

// Auto-run if this file is executed directly
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

if (process.argv[1] === __filename) {
  seedCardioExercises().catch(console.error);
}