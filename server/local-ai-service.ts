import type { Exercise } from "@shared/schema";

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

// Smart local workout generation based on keywords and patterns
export function generateWorkoutLocally(request: WorkoutRequest): GeneratedWorkout {
  const { userInput, availableExercises } = request;
  const input = userInput.toLowerCase();

  // Extract duration (default to 45 minutes)
  const durationMatch = input.match(/(\d+)[\s-]*(min|minute|hour)/);
  let duration = 45;
  if (durationMatch) {
    const num = parseInt(durationMatch[1]);
    const unit = durationMatch[2];
    duration = unit.includes('hour') ? num * 60 : num;
  }

  // Extract difficulty
  let difficulty = "intermediate";
  if (input.includes('beginner') || input.includes('easy') || input.includes('start')) {
    difficulty = "beginner";
  } else if (input.includes('advanced') || input.includes('hard') || input.includes('intense') || input.includes('expert')) {
    difficulty = "advanced";
  }

  // First, try to find specific exercises mentioned by name
  const specificExercises: Exercise[] = [];
  const exerciseNames = availableExercises.map(ex => ex.name.toLowerCase());
  
  // Check for specific exercise names in the input
  const addedExerciseIds = new Set<string>(); // Prevent duplicates
  
  availableExercises.forEach(exercise => {
    if (addedExerciseIds.has(exercise.id)) return; // Skip if already added
    
    const exerciseName = exercise.name.toLowerCase();
    const exerciseWords = exerciseName.split(/[\s-]+/);
    
    // Check if exercise name is directly mentioned
    if (input.includes(exerciseName)) {
      specificExercises.push(exercise);
      addedExerciseIds.add(exercise.id);
      return;
    }
    
    // Also check common variations/synonyms with more precise matching
    const synonyms = {
      'squat': ['squat'],
      'deadlift': ['deadlift'],
      'bench': ['bench press', 'bench'],
      'pullup': ['pull-up', 'pullup', 'chin-up'],
      'pushup': ['push-up', 'pushup'],
      'row': ['row'],
      'curl': ['curl'],
      'press': ['press'],
      'pulldown': ['pulldown', 'lat pulldown'],
      'dip': ['dip'],
      'lunge': ['lunge'],
      'plank': ['plank']
    };
    
    // Only match synonyms if they are key parts of the exercise name
    Object.entries(synonyms).forEach(([key, variations]) => {
      if (variations.some(variation => input.includes(variation)) && 
          exerciseName.includes(key)) {
        // Prioritize primary exercise variations (avoid duplicates like multiple bench press types)
        if (key === 'bench' && input.includes('bench')) {
          // For "bench", prefer barbell bench press over dumbbell if both exist
          if (exerciseName.includes('barbell') && 
              !specificExercises.some(ex => ex.name.toLowerCase().includes('barbell') && ex.name.toLowerCase().includes('bench'))) {
            specificExercises.push(exercise);
            addedExerciseIds.add(exercise.id);
          } else if (!exerciseName.includes('barbell') && !exerciseName.includes('dumbbell') &&
                     !specificExercises.some(ex => ex.name.toLowerCase().includes('bench'))) {
            specificExercises.push(exercise);
            addedExerciseIds.add(exercise.id);
          }
        } else {
          if (!specificExercises.find(ex => ex.id === exercise.id)) {
            specificExercises.push(exercise);
            addedExerciseIds.add(exercise.id);
          }
        }
      }
    });
  });

  // Determine workout type and create intelligent naming based on keywords
  let category = "weightlifting";
  let workoutName = "Custom Workout";
  let description = "Personalized workout based on your preferences";
  
  // Create names based on keywords in user input
  function createWorkoutNameFromInput(userInput: string, duration: number): { name: string, desc: string, cat: string } {
    const input = userInput.toLowerCase();
    
    // Time-based naming
    let timePrefix = "";
    if (duration <= 15) timePrefix = "Quick ";
    else if (duration <= 30) timePrefix = "Express ";
    else if (duration >= 60) timePrefix = "Extended ";
    
    // Body part detection
    if (input.includes('upper body') || (input.includes('chest') && input.includes('back'))) {
      return {
        name: `${timePrefix}Upper Body Blast`,
        desc: `Complete upper body strength training workout`,
        cat: "weightlifting"
      };
    }
    if (input.includes('lower body') || (input.includes('legs') && input.includes('glutes'))) {
      return {
        name: `${timePrefix}Lower Body Power`,
        desc: `Comprehensive lower body strength training`,
        cat: "weightlifting"
      };
    }
    if (input.includes('full body') || input.includes('total body')) {
      return {
        name: `${timePrefix}Full Body Fusion`,
        desc: `Complete full-body strength training workout`,
        cat: "weightlifting"
      };
    }
    
    // Specific muscle groups
    if (input.includes('chest') || input.includes('pecs')) {
      return { name: `${timePrefix}Chest Builder`, desc: "Chest-focused strength training", cat: "weightlifting" };
    }
    if (input.includes('back') || input.includes('lats')) {
      return { name: `${timePrefix}Back Attack`, desc: "Back and pulling strength workout", cat: "weightlifting" };
    }
    if (input.includes('shoulders') || input.includes('delts')) {
      return { name: `${timePrefix}Shoulder Sculptor`, desc: "Shoulder strength and definition", cat: "weightlifting" };
    }
    if (input.includes('arms') || input.includes('biceps') || input.includes('triceps')) {
      return { name: `${timePrefix}Arm Annihilator`, desc: "Complete arm strength training", cat: "weightlifting" };
    }
    if (input.includes('legs') || input.includes('quads') || input.includes('hamstrings')) {
      return { name: `${timePrefix}Leg Crusher`, desc: "Lower body strength and power", cat: "weightlifting" };
    }
    if (input.includes('core') || input.includes('abs')) {
      return { name: `${timePrefix}Core Crusher`, desc: "Core strength and stability training", cat: "functional" };
    }
    
    // Workout style detection
    if (input.includes('cardio') || input.includes('conditioning')) {
      return { name: `${timePrefix}Cardio Blast`, desc: "High-intensity cardio conditioning", cat: "cardio" };
    }
    if (input.includes('hiit') || input.includes('high intensity')) {
      return { name: `${timePrefix}HIIT Attack`, desc: "High-intensity interval training", cat: "cardio" };
    }
    if (input.includes('strength') || input.includes('lifting')) {
      return { name: `${timePrefix}Strength Session`, desc: "Pure strength training workout", cat: "weightlifting" };
    }
    if (input.includes('functional') || input.includes('movement')) {
      return { name: `${timePrefix}Functional Flow`, desc: "Movement-based functional training", cat: "functional" };
    }
    if (input.includes('bodyweight') || input.includes('calisthenics')) {
      return { name: `${timePrefix}Bodyweight Burn`, desc: "No-equipment bodyweight training", cat: "functional" };
    }
    if (input.includes('circuit') || input.includes('rounds')) {
      return { name: `${timePrefix}Circuit Challenge`, desc: "Multi-station circuit training", cat: "functional" };
    }
    if (input.includes('stretch') || input.includes('recovery') || input.includes('mobility') || input.includes('flexibility') || input.includes('cool down') || input.includes('yoga')) {
      return { name: `${timePrefix}Stretch & Recovery`, desc: "Mobility and recovery focused session", cat: "stretch-recovery" };
    }
    
    // Intensity/goal detection
    if (input.includes('beginner') || input.includes('easy') || input.includes('starter')) {
      return { name: `${timePrefix}Beginner Builder`, desc: "Perfect starter workout", cat: "weightlifting" };
    }
    if (input.includes('advanced') || input.includes('intense') || input.includes('hardcore')) {
      return { name: `${timePrefix}Advanced Assault`, desc: "High-intensity advanced training", cat: "weightlifting" };
    }
    if (input.includes('fat burn') || input.includes('weight loss')) {
      return { name: `${timePrefix}Fat Burner`, desc: "Metabolic fat-burning workout", cat: "cardio" };
    }
    if (input.includes('muscle') || input.includes('mass') || input.includes('gain')) {
      return { name: `${timePrefix}Muscle Builder`, desc: "Muscle-building strength training", cat: "weightlifting" };
    }
    
    // Default fallback with time consideration
    return {
      name: duration <= 20 ? "Quick Fitness Fix" : duration >= 60 ? "Complete Training Session" : "Power Workout",
      desc: "Balanced strength and conditioning workout",
      cat: "weightlifting"
    };
  }
  
  // Generate name from user input
  const nameInfo = createWorkoutNameFromInput(userInput, duration);
  workoutName = nameInfo.name;
  description = nameInfo.desc;
  category = nameInfo.cat;
  
  // If specific exercises were mentioned, append that info
  if (specificExercises.length > 0) {
    const exerciseTypes = specificExercises.map(ex => ex.name.toLowerCase());
    
    // Override with specific exercise combinations
    if (exerciseTypes.some(name => name.includes('squat')) && 
        exerciseTypes.some(name => name.includes('deadlift')) && 
        exerciseTypes.some(name => name.includes('bench'))) {
      workoutName = "Big 3 Powerlifting";
      description = "The big three: squat, bench press, and deadlift";
    } else if (exerciseTypes.some(name => name.includes('squat')) || 
               exerciseTypes.some(name => name.includes('deadlift'))) {
      workoutName = `${duration <= 30 ? "Quick " : ""}Lower Body Power`;
      description = "Heavy compound movements for legs and posterior chain";
    } else if (exerciseTypes.some(name => name.includes('bench')) || 
               exerciseTypes.some(name => name.includes('press'))) {
      workoutName = `${duration <= 30 ? "Quick " : ""}Upper Body Press`;
      description = "Upper body pressing strength workout";
    }
  }

  // If no specific exercises mentioned, fall back to traditional categorization
  else {
    let targetMuscleGroups: string[] = [];
    
    // Cardio detection
    if (input.includes('cardio') || input.includes('running') || input.includes('endurance') || 
        input.includes('hiit') || input.includes('conditioning')) {
      category = "cardio";
      workoutName = "Cardio Session";
      description = "High-intensity cardio and conditioning workout";
    }
    // Stretch and recovery detection
    else if (input.includes('stretch') || input.includes('recovery') || input.includes('mobility') || 
             input.includes('flexibility') || input.includes('cool down') || input.includes('yoga')) {
      category = "stretch-recovery";
      workoutName = "Stretch & Recovery";
      description = "Mobility and recovery focused session";
    }
    // Functional detection
    else if (input.includes('functional') || input.includes('movement') || input.includes('core') ||
             input.includes('stability') || input.includes('bodyweight')) {
      category = "functional";
      workoutName = "Functional Training";
      description = "Movement-based functional training workout";
    }
    // Specific muscle group detection - STRICT filtering by workout type
    else {
      // Push workout - ONLY chest, shoulders, triceps
      if (input.includes('push')) {
        targetMuscleGroups = ["chest", "shoulders", "triceps", "pectorals", "deltoids", "front delt", "side delt"];
        workoutName = "Push Day";
        description = "Chest, shoulders, and triceps focused workout";
      }
      // Pull workout - ONLY back and biceps
      else if (input.includes('pull')) {
        targetMuscleGroups = ["back", "biceps", "lats", "rhomboids", "rear delt", "traps", "upper back", "mid back", "lower back"];
        workoutName = "Pull Day";
        description = "Back and biceps focused workout";
      }
      // Legs workout - ONLY quads, hamstrings, glutes, calves
      else if (input.includes('legs') || input.includes('leg day') || input.includes('lower body')) {
        targetMuscleGroups = ["quadriceps", "hamstrings", "glutes", "calves", "quads", "legs", "thighs", "hip"];
        workoutName = "Leg Day";
        description = "Lower body strength workout";
      }
      // Chest/Back workout - ONLY chest and back muscles
      else if ((input.includes('chest') && input.includes('back')) || input.includes('chest/back') || input.includes('chest-back')) {
        targetMuscleGroups = ["chest", "back", "lats", "pectorals", "rhomboids", "traps", "upper back", "mid back"];
        workoutName = "Chest & Back Power";
        description = "Complete chest and back training session";
      }
      // Arms workout - ONLY biceps and triceps
      else if (input.includes('arms') || (input.includes('bicep') && input.includes('tricep'))) {
        targetMuscleGroups = ["biceps", "triceps", "forearms", "arms", "brachialis"];
        workoutName = "Arm Workout";
        description = "Biceps and triceps focused workout";
      }
      // Single muscle group detection (for AI chat requests)
      else if (input.includes('chest') || input.includes('pec')) {
        targetMuscleGroups = ["chest", "pectorals"];
        workoutName = "Chest Workout";
        description = "Chest focused training";
      }
      else if (input.includes('back') || input.includes('lat')) {
        targetMuscleGroups = ["back", "lats", "rhomboids", "traps", "upper back", "mid back"];
        workoutName = "Back Workout";
        description = "Back focused training";
      }
      else if (input.includes('shoulder') || input.includes('delt')) {
        targetMuscleGroups = ["shoulders", "deltoids", "front delt", "side delt", "rear delt"];
        workoutName = "Shoulder Workout";
        description = "Shoulder focused training";
      }
      else if (input.includes('bicep')) {
        targetMuscleGroups = ["biceps", "brachialis"];
        workoutName = "Bicep Workout";
        description = "Bicep focused training";
      }
      else if (input.includes('tricep')) {
        targetMuscleGroups = ["triceps"];
        workoutName = "Tricep Workout";
        description = "Tricep focused training";
      }
      // Upper body (broader)
      else if (input.includes('upper')) {
        targetMuscleGroups = ["chest", "back", "shoulders", "biceps", "triceps", "lats", "pectorals", "deltoids"];
        workoutName = "Upper Body";
        description = "Complete upper body workout";
      }
      // Full body
      else if (input.includes('full') || input.includes('total') || input.includes('whole')) {
        targetMuscleGroups = ["chest", "back", "shoulders", "biceps", "triceps", "quadriceps", "hamstrings", "glutes"];
        workoutName = "Full Body Workout";
        description = "Complete full-body training session";
      }
      // Default to upper body if no specific muscles mentioned
      else {
        targetMuscleGroups = ["chest", "back", "shoulders"];
        workoutName = "Upper Body Workout";
        description = "General upper body training";
      }
    }
    
    // Filter exercises by muscle groups for traditional categorization
    let filteredExercises = availableExercises.filter(ex => ex.category === category);
    
    if (category === "weightlifting" && targetMuscleGroups.length > 0) {
      const muscleFiltered = filteredExercises.filter(exercise => 
        exercise.muscleGroups && exercise.muscleGroups.some(muscle => 
          targetMuscleGroups.some(target => 
            muscle.toLowerCase().includes(target.toLowerCase()) || 
            target.toLowerCase().includes(muscle.toLowerCase())
          )
        )
      );
      
      // If we found muscle-matched exercises, use them; otherwise keep all weightlifting exercises
      if (muscleFiltered.length > 0) {
        filteredExercises = muscleFiltered;
      }
    }
    
    // If no exercises found in the category, try any exercises matching muscle groups
    if (filteredExercises.length === 0 && targetMuscleGroups.length > 0) {
      filteredExercises = availableExercises.filter(exercise => 
        exercise.muscleGroups && exercise.muscleGroups.some(muscle => 
          targetMuscleGroups.some(target => 
            muscle.toLowerCase().includes(target.toLowerCase()) || 
            target.toLowerCase().includes(muscle.toLowerCase())
          )
        )
      );
    }
    
    // Final fallback: use all weightlifting exercises
    if (filteredExercises.length === 0) {
      filteredExercises = availableExercises.filter(ex => ex.category === 'weightlifting');
    }
    
    // Randomize the filtered exercises using Fisher-Yates shuffle
    const shuffledFiltered = [...filteredExercises];
    for (let i = shuffledFiltered.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledFiltered[i], shuffledFiltered[j]] = [shuffledFiltered[j], shuffledFiltered[i]];
    }
    
    specificExercises.push(...shuffledFiltered);
  }

  // Determine number of exercises based on duration with randomization for variety
  let numExercises;
  if (duration <= 30) {
    numExercises = Math.floor(Math.random() * 2) + 3; // 30 minutes = 3-4 exercises (randomized)
  } else if (duration <= 45) {
    numExercises = Math.floor(Math.random() * 2) + 4; // 45 minutes = 4-5 exercises (randomized)
  } else if (duration <= 60) {
    numExercises = Math.floor(Math.random() * 2) + 5; // 60 minutes = 5-6 exercises (randomized)
  } else if (duration <= 75) {
    numExercises = Math.floor(Math.random() * 2) + 6; // 75 minutes = 6-7 exercises (randomized)
  } else {
    numExercises = Math.floor(Math.random() * 2) + 6; // 75+ minutes = 6-7 exercises max (randomized)
  }
  
  // Remove duplicates and limit to specified number of exercises
  const uniqueSpecificExercises = specificExercises.filter((exercise, index, self) => 
    self.findIndex(ex => ex.id === exercise.id) === index
  );
  
  // Trim to exact number needed if we have too many specific exercises
  let selectedExercises: Exercise[] = uniqueSpecificExercises.slice(0, numExercises);
  
  // If we need more exercises, add complementary ones
  if (selectedExercises.length < numExercises) {
    const remainingSlots = numExercises - selectedExercises.length;
    const usedIds = new Set(selectedExercises.map(ex => ex.id));
    
    // Find complementary exercises from same or related categories
    const complementaryExercises = availableExercises.filter(ex => {
      if (usedIds.has(ex.id)) return false;
      
      // For mixed workouts, allow different categories
      if (selectedExercises.length > 0) {
        const selectedCategories = Array.from(new Set(selectedExercises.map(ex => ex.category)));
        if (selectedCategories.length > 1) {
          return true; // Allow any category for hybrid workouts
        }
        return ex.category === selectedExercises[0].category;
      }
      
      return ex.category === category;
    });
    
    // Add complementary exercises, ensuring no duplicates with better randomization
    const shuffledComplementary = [...complementaryExercises];
    // Fisher-Yates shuffle for better randomization
    for (let i = shuffledComplementary.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledComplementary[i], shuffledComplementary[j]] = [shuffledComplementary[j], shuffledComplementary[i]];
    }
    const additionalExercises = shuffledComplementary.slice(0, remainingSlots);
    
    selectedExercises.push(...additionalExercises);
  }
  
  // Final deduplication check and trim to exact count
  selectedExercises = selectedExercises
    .filter((exercise, index, self) => self.findIndex(ex => ex.id === exercise.id) === index)
    .slice(0, numExercises);
  
  // If still no exercises, use fallback with better randomization
  if (selectedExercises.length === 0) {
    const shuffledFallback = [...availableExercises];
    // Fisher-Yates shuffle for better randomization
    for (let i = shuffledFallback.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledFallback[i], shuffledFallback[j]] = [shuffledFallback[j], shuffledFallback[i]];
    }
    selectedExercises = shuffledFallback.slice(0, numExercises);
  }

  // Generate workout exercises with appropriate sets/reps/weights
  const workoutExercises = selectedExercises.map(exercise => {
    let sets = 3;
    let reps = 10;
    let weight = 0;

    if (category === "weightlifting") {
      // Adjust based on difficulty
      if (difficulty === "beginner") {
        sets = 2;
        reps = 12;
      } else if (difficulty === "advanced") {
        sets = 4;
        reps = 8;
      }

      // Set starting weights based on equipment
      if (exercise.equipment !== "bodyweight" && exercise.equipment !== "none") {
        if (exercise.name.toLowerCase().includes("barbell")) {
          weight = 45;
        } else if (exercise.name.toLowerCase().includes("dumbbell")) {
          weight = 25;
        } else {
          weight = 35;
        }
      }
    } else if (category === "cardio") {
      sets = 4;
      reps = 1; // Represents rounds/intervals
      weight = 0;
    } else { // functional
      sets = 3;
      reps = difficulty === "beginner" ? 15 : difficulty === "advanced" ? 20 : 12;
      weight = 0;
    }

    return {
      exerciseId: exercise.id,
      sets,
      reps,
      weight
    };
  });

  return {
    name: workoutName,
    description,
    category,
    exercises: workoutExercises,
    estimatedDuration: duration,
    difficulty
  };
}