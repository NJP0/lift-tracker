// Muscle groups, the built-in exercise library and the default split.

export const MUSCLES = [
  'chest', 'frontDelts', 'sideDelts', 'rearDelts', 'lats', 'upperBack', 'lowerBack',
  'biceps', 'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'adductors', 'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_INFO: Record<Muscle, { label: string; region: 'Push' | 'Pull' | 'Legs' | 'Core'; halfLifeHours: number }> = {
  chest:      { label: 'Chest',        region: 'Push', halfLifeHours: 28 },
  frontDelts: { label: 'Front delts',  region: 'Push', halfLifeHours: 22 },
  sideDelts:  { label: 'Side delts',   region: 'Push', halfLifeHours: 20 },
  triceps:    { label: 'Triceps',      region: 'Push', halfLifeHours: 22 },
  lats:       { label: 'Lats',         region: 'Pull', halfLifeHours: 28 },
  upperBack:  { label: 'Upper back',   region: 'Pull', halfLifeHours: 26 },
  rearDelts:  { label: 'Rear delts',   region: 'Pull', halfLifeHours: 20 },
  biceps:     { label: 'Biceps',       region: 'Pull', halfLifeHours: 22 },
  forearms:   { label: 'Forearms',     region: 'Pull', halfLifeHours: 18 },
  quads:      { label: 'Quads',        region: 'Legs', halfLifeHours: 32 },
  hamstrings: { label: 'Hamstrings',   region: 'Legs', halfLifeHours: 34 },
  glutes:     { label: 'Glutes',       region: 'Legs', halfLifeHours: 30 },
  adductors:  { label: 'Adductors',    region: 'Legs', halfLifeHours: 28 },
  calves:     { label: 'Calves',       region: 'Legs', halfLifeHours: 18 },
  lowerBack:  { label: 'Lower back',   region: 'Core', halfLifeHours: 36 },
  abs:        { label: 'Abs',          region: 'Core', halfLifeHours: 18 },
};

/** How much each muscle is worked by one set: 1 = prime mover, ~0.5 = strong secondary, ~0.25 = minor. */
export type MuscleMap = Partial<Record<Muscle, number>>;

export interface Exercise {
  id: string;
  name: string;
  muscles: MuscleMap;
  /** Bodyweight movement: the weight field is added load. */
  bodyweight?: boolean;
  custom?: boolean;
}

const ex = (id: string, name: string, muscles: MuscleMap, bodyweight = false): Exercise =>
  ({ id, name, muscles, ...(bodyweight ? { bodyweight } : {}) });

export const DEFAULT_EXERCISES: Exercise[] = [
  // Push
  ex('bench-press', 'Barbell Bench Press', { chest: 1, frontDelts: 0.5, triceps: 0.5 }),
  ex('incline-db-press', 'Incline Dumbbell Press', { chest: 1, frontDelts: 0.6, triceps: 0.4 }),
  ex('incline-bench-press', 'Incline Barbell Press', { chest: 1, frontDelts: 0.6, triceps: 0.5 }),
  ex('db-bench-press', 'Dumbbell Bench Press', { chest: 1, frontDelts: 0.5, triceps: 0.4 }),
  ex('ohp', 'Overhead Press', { frontDelts: 1, sideDelts: 0.5, triceps: 0.5, upperBack: 0.25, abs: 0.25 }),
  ex('standing-shoulder-press', 'Standing Shoulder Press', { frontDelts: 1, sideDelts: 0.5, triceps: 0.5, upperBack: 0.25, abs: 0.25 }),
  ex('seated-db-press', 'Seated Dumbbell Shoulder Press', { frontDelts: 1, sideDelts: 0.5, triceps: 0.5 }),
  ex('dips', 'Dips', { chest: 0.8, triceps: 0.8, frontDelts: 0.5 }, true),
  ex('cable-fly', 'Cable Fly', { chest: 1, frontDelts: 0.25 }),
  ex('pec-deck', 'Pec Deck', { chest: 1, frontDelts: 0.25 }),
  ex('machine-chest-press', 'Machine Chest Press', { chest: 1, frontDelts: 0.4, triceps: 0.4 }),
  ex('lateral-raise', 'Lateral Raise', { sideDelts: 1 }),
  ex('pushdown', 'Triceps Pushdown', { triceps: 1 }),
  ex('oh-triceps-ext', 'Overhead Triceps Extension', { triceps: 1 }),
  ex('one-arm-triceps-ext', 'One-Arm Triceps Extension', { triceps: 1 }),
  ex('skullcrusher', 'Skull Crusher', { triceps: 1 }),
  // Pull
  ex('deadlift', 'Deadlift', { hamstrings: 0.75, glutes: 0.75, lowerBack: 1, upperBack: 0.5, quads: 0.4, forearms: 0.5, lats: 0.25 }),
  ex('pull-up', 'Pull-Up', { lats: 1, biceps: 0.5, upperBack: 0.5, rearDelts: 0.25, forearms: 0.25 }, true),
  ex('chin-up', 'Chin-Up', { lats: 1, biceps: 0.7, upperBack: 0.4, forearms: 0.25 }, true),
  ex('lat-pulldown', 'Lat Pulldown', { lats: 1, biceps: 0.5, upperBack: 0.4, rearDelts: 0.25 }),
  ex('barbell-row', 'Barbell Row', { upperBack: 1, lats: 0.75, rearDelts: 0.5, biceps: 0.4, lowerBack: 0.4, forearms: 0.25 }),
  ex('cs-row', 'Chest-Supported Row', { upperBack: 1, lats: 0.6, rearDelts: 0.5, biceps: 0.4 }),
  ex('cable-row', 'Seated Cable Row', { upperBack: 1, lats: 0.75, rearDelts: 0.4, biceps: 0.4 }),
  ex('db-row', 'One-Arm Dumbbell Row', { lats: 1, upperBack: 0.75, rearDelts: 0.3, biceps: 0.4 }),
  ex('t-bar-row', 'T-Bar Row', { upperBack: 1, lats: 0.75, rearDelts: 0.5, biceps: 0.4, lowerBack: 0.3, forearms: 0.25 }),
  ex('face-pull', 'Face Pull', { rearDelts: 1, upperBack: 0.5 }),
  ex('rear-delt-fly', 'Rear Delt Fly', { rearDelts: 1, upperBack: 0.3 }),
  ex('pec-deck-rear-delt', 'Pec Deck Rear Delt Fly', { rearDelts: 1, upperBack: 0.4 }),
  ex('shrug', 'Shrug', { upperBack: 1, forearms: 0.25 }),
  ex('barbell-curl', 'Barbell Curl', { biceps: 1, forearms: 0.3 }),
  ex('db-curl', 'Dumbbell Curl', { biceps: 1, forearms: 0.3 }),
  ex('hammer-curl', 'Hammer Curl', { biceps: 0.75, forearms: 0.75 }),
  ex('rope-hammer-curl', 'Rope Hammer Curl', { biceps: 0.75, forearms: 0.75 }),
  ex('preacher-curl', 'Preacher Curl', { biceps: 1 }),
  // Legs
  ex('back-squat', 'Back Squat', { quads: 1, glutes: 0.75, adductors: 0.5, lowerBack: 0.4, abs: 0.25 }),
  ex('front-squat', 'Front Squat', { quads: 1, glutes: 0.5, adductors: 0.4, upperBack: 0.3, abs: 0.3 }),
  ex('hack-squat', 'Hack Squat', { quads: 1, glutes: 0.5, adductors: 0.3 }),
  ex('pendulum-squat', 'Pendulum Squat', { quads: 1, glutes: 0.5, adductors: 0.3 }),
  ex('leg-press', 'Leg Press', { quads: 1, glutes: 0.5, adductors: 0.4 }),
  ex('single-leg-press', 'Single-Leg Leg Press', { quads: 1, glutes: 0.5, adductors: 0.3 }),
  ex('bss', 'Bulgarian Split Squat', { quads: 1, glutes: 0.75, adductors: 0.4 }),
  ex('rdl', 'Romanian Deadlift', { hamstrings: 1, glutes: 0.75, lowerBack: 0.6, forearms: 0.3 }),
  ex('sldl', 'Stiff-Legged Deadlift', { hamstrings: 1, glutes: 0.6, lowerBack: 0.75, forearms: 0.3 }),
  ex('hip-thrust', 'Hip Thrust', { glutes: 1, hamstrings: 0.3 }),
  ex('leg-ext', 'Leg Extension', { quads: 1 }),
  ex('single-leg-ext', 'Single-Leg Extension', { quads: 1 }),
  ex('lying-leg-curl', 'Lying Leg Curl', { hamstrings: 1 }),
  ex('seated-leg-curl', 'Seated Leg Curl', { hamstrings: 1 }),
  ex('standing-calf', 'Standing Calf Raise', { calves: 1 }),
  ex('seated-calf', 'Seated Calf Raise', { calves: 1 }),
  ex('adductor-machine', 'Adductor Machine', { adductors: 1 }),
  // Core
  ex('hanging-leg-raise', 'Hanging Leg Raise', { abs: 1, forearms: 0.25 }, true),
  ex('cable-crunch', 'Cable Crunch', { abs: 1 }),
  ex('back-ext', 'Back Extension', { lowerBack: 0.8, glutes: 0.6, hamstrings: 0.5 }, true),
];

export interface Template {
  id: string;
  name: string;
  /** Position in the rotation. */
  order: number;
  exerciseIds: string[];
  sets: number;
  reps: number;
}

export const DEFAULT_TEMPLATES: Template[] = [
  { id: 'lower', name: 'Lower', order: 0, sets: 3, reps: 6,
    exerciseIds: ['back-squat', 'rdl', 'leg-press', 'lying-leg-curl', 'standing-calf'] },
  { id: 'upper', name: 'Upper', order: 1, sets: 3, reps: 6,
    exerciseIds: ['bench-press', 'barbell-row', 'ohp', 'lat-pulldown', 'db-curl', 'pushdown'] },
  { id: 'legs', name: 'Legs', order: 2, sets: 3, reps: 6,
    exerciseIds: ['hack-squat', 'hip-thrust', 'bss', 'seated-leg-curl', 'leg-ext', 'seated-calf'] },
  { id: 'pull', name: 'Pull', order: 3, sets: 3, reps: 6,
    exerciseIds: ['pull-up', 'cs-row', 'cable-row', 'face-pull', 'barbell-curl', 'hammer-curl'] },
  { id: 'push', name: 'Push', order: 4, sets: 3, reps: 6,
    exerciseIds: ['incline-db-press', 'seated-db-press', 'dips', 'cable-fly', 'lateral-raise', 'oh-triceps-ext'] },
];
