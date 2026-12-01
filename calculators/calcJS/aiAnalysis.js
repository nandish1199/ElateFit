(function () {
  "use strict";

  const MICRO_DEFS = [
    {
      key: "vitaminA",
      label: "Vitamin A",
      shortSymbol: "Vit A",
      category: "Vitamin",
      unit: "mcg",
      rdaMale: 1000,
      rdaFemale: 840,
      suggestions: "Carrots, spinach, sweet potato, mango, milk, eggs.",
    },
    {
      key: "vitaminC",
      label: "Vitamin C",
      shortSymbol: "Vit C",
      category: "Vitamin",
      unit: "mg",
      rdaMale: 80,
      rdaFemale: 65,
      suggestions: "Amla, guava, oranges, lemon, bell peppers, broccoli.",
    },
    {
      key: "vitaminD",
      label: "Vitamin D",
      shortSymbol: "Vit D",
      category: "Vitamin",
      unit: "mcg",
      rdaMale: 15,
      rdaFemale: 15,
      suggestions: "Morning sunlight, fortified milk, egg yolks, mushrooms, fatty fish.",
    },
    {
      key: "vitaminB12",
      label: "Vitamin B12",
      shortSymbol: "B12",
      category: "Vitamin",
      unit: "mcg",
      rdaMale: 2.2,
      rdaFemale: 2.2,
      suggestions: "Milk, curd/yogurt, paneer, eggs, fish, fortified cereals.",
    },
    {
      key: "iron",
      label: "Iron",
      shortSymbol: "Fe",
      category: "Mineral",
      unit: "mg",
      rdaMale: 19,
      rdaFemale: 29,
      suggestions: "Spinach, lentils, chickpeas, jaggery, beetroot, pumpkin seeds.",
    },
    {
      key: "calcium",
      label: "Calcium",
      shortSymbol: "Ca",
      category: "Mineral",
      unit: "mg",
      rdaMale: 1000,
      rdaFemale: 1000,
      suggestions: "Milk, curd, paneer, ragi (finger millet), sesame seeds, almonds.",
    },
    {
      key: "magnesium",
      label: "Magnesium",
      shortSymbol: "Mg",
      category: "Mineral",
      unit: "mg",
      rdaMale: 440,
      rdaFemale: 370,
      suggestions: "Almonds, pumpkin seeds, oats, spinach, banana, black gram.",
    },
    {
      key: "zinc",
      label: "Zinc",
      shortSymbol: "Zn",
      category: "Mineral",
      unit: "mg",
      rdaMale: 17,
      rdaFemale: 13.2,
      suggestions: "Pumpkin seeds, chickpeas, peanuts, whole grains, dairy.",
    },
    {
      key: "potassium",
      label: "Potassium",
      shortSymbol: "K",
      category: "Mineral",
      unit: "mg",
      rdaMale: 3500,
      rdaFemale: 3500,
      suggestions: "Banana, coconut water, potato, spinach, watermelon, lentils.",
    },
  ];

  const EXERCISE_GROUPS = {
    Chest: ["Bench Press", "Incline Bench Press", "Decline Bench Press", "Chest Fly", "Push-up", "Cable Crossover", "Pec Deck Fly", "Chest Dip", "Dumbbell Pullover"],
    Back: ["Deadlift", "Lat Pulldown", "Barbell Row", "Seated Cable Row", "Pull-up", "T-Bar Row", "Single-Arm Dumbbell Row", "Chin-up", "Straight-Arm Pulldown", "Rack Pull", "Hyperextension", "Good Morning"],
    Shoulders: ["Shoulder Press", "Lateral Raise", "Front Raise", "Rear Delt Fly", "Face Pull", "Arnold Press", "Upright Row", "Cable Lateral Raise", "Reverse Pec Deck", "Barbell Shrug", "Dumbbell Shrug", "Farmer Walk"],
    Arms: ["Biceps Curl", "Hammer Curl", "Preacher Curl", "Concentration Curl", "Incline Dumbbell Curl", "Cable Curl", "Zottman Curl", "Spider Curl", "Triceps Extension", "Tricep Pushdown", "Skull Crusher", "Close-Grip Bench Press", "Overhead Cable Extension", "Tricep Kickback", "Tricep Dip"],
    Legs: ["Squat", "Leg Press", "Romanian Deadlift", "Bulgarian Split Squat", "Leg Extension", "Hamstring Curl", "Calf Raise", "Front Squat", "Goblet Squat", "Hack Squat", "Hip Thrust", "Glute Bridge", "Walking Lunge", "Step-up", "Seated Calf Raise"],
    Core: ["Crunch", "Plank", "Hanging Leg Raise", "Russian Twist", "Bicycle Crunch", "Ab Wheel Rollout", "Mountain Climbers", "Dead Bug", "Side Plank"],
  };

  let state = {
    activeTab: "week",
    weekMicroFilter: "deficient",
    monthMicroFilter: "deficient",
    weekMetrics: null,
    monthMetrics: null,
    actionPlan: null,
    profile: null,
  };

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function dayKey(value) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function openExistingDb(name) {
    return new Promise((resolve) => {
      const req = indexedDB.open(name);
      let missing = false;
      req.onupgradeneeded = (e) => {
        if (e.oldVersion === 0) {
          missing = true;
          e.target.transaction.abort();
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(missing ? null : null);
      req.onblocked = () => resolve(null);
    });
  }

  async function readAllFromStore(dbName, storeName) {
    const db = await openExistingDb(dbName);
    if (!db) return [];
    if (!db.objectStoreNames.contains(storeName)) {
      db.close();
      return [];
    }
    return new Promise((resolve) => {
      try {
        const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
        req.onsuccess = () => {
          const res = req.result || [];
          db.close();
          resolve(res);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch (_) {
        db.close();
        resolve([]);
      }
    });
  }

  function readLocalJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function resolveMuscleGroup(exercise) {
    if (!exercise) return "Core";
    const norm = String(exercise).trim().toLowerCase();
    for (const [group, list] of Object.entries(EXERCISE_GROUPS)) {
      if (list.some((item) => item.toLowerCase() === norm)) {
        return group;
      }
    }
    if (/curl|tricep|bicep|dip|pushdown|skull/.test(norm)) return "Arms";
    if (/squat|lunge|leg|calf|glute|hip/.test(norm)) return "Legs";
    if (/bench|chest|pec|push-?up|fly/.test(norm)) return "Chest";
    if (/row|pull|lat|deadlift|back/.test(norm)) return "Back";
    if (/shoulder|delt|shrug|raise|press/.test(norm)) return "Shoulders";
    return "Core";
  }

  function computeMicroAnalysis(foodEntries, dayCount, gender) {
    const isFemale = String(gender || "").toLowerCase() === "female";
    const totals = {};
    MICRO_DEFS.forEach((def) => {
      totals[def.key] = 0;
    });

    foodEntries.forEach((entry) => {
      MICRO_DEFS.forEach((def) => {
        const val = Number(entry[def.key] ?? entry.micros?.[def.key] ?? 0);
        if (Number.isFinite(val)) totals[def.key] += val;
      });
    });

    const items = MICRO_DEFS.map((def) => {
      const targetDaily = isFemale ? def.rdaFemale : def.rdaMale;
      const targetTotal = targetDaily * dayCount;
      const consumedTotal = totals[def.key] || 0;
      const consumedDailyAvg = consumedTotal / dayCount;
      const percentFulfilled = targetTotal > 0 ? Math.min(200, (consumedTotal / targetTotal) * 100) : 100;
      const isDeficient = percentFulfilled < 80;
      const deficitTotal = Math.max(0, targetTotal - consumedTotal);
      let severityLabel = "Adequate";
      if (isDeficient) {
        severityLabel = percentFulfilled < 40 ? "Severe Deficit" : percentFulfilled < 70 ? "Moderate Deficit" : "Mild Deficit";
      }
      return {
        def,
        targetDaily,
        targetTotal,
        consumedTotal,
        consumedDailyAvg,
        percentFulfilled,
        isDeficient,
        deficitTotal,
        severityLabel,
      };
    });

    const avgFulfillment = items.reduce((sum, item) => sum + Math.min(100, item.percentFulfilled), 0) / items.length;
    return {
      dayCount,
      adequacyScore: Math.round(avgFulfillment),
      items,
      deficientItems: items.filter((i) => i.isDeficient).sort((a, b) => a.percentFulfilled - b.percentFulfilled),
      vitamins: items.filter((i) => i.def.category === "Vitamin"),
      minerals: items.filter((i) => i.def.category === "Mineral"),
    };
  }

  function formatMicroAmount(val) {
    if (!val) return "0";
    if (val >= 100) return String(Math.round(val));
    if (val >= 10) return val.toFixed(1);
    return val.toFixed(2);
  }

  async function loadAndCompute() {
    const [workouts, foodEntries, profiles, weightEntries] = await Promise.all([
      readAllFromStore("elateFitWorkoutDB", "workouts"),
      readAllFromStore("elateFitNutritionDB", "foodEntries"),
      readAllFromStore("elateFitUserProfileDB", "profiles"),
      readAllFromStore("elateFitWeightTrackerDB", "weights"),
    ]);

    const profile = profiles[0] || null;
    state.profile = profile;

    const cardioDays = new Set(readLocalJson("elateFitCardioCompletedDays", []));
    const stretchDays = new Set(readLocalJson("elateFitStretchCompletedDays", []));
    const breatheDays = new Set(readLocalJson("elateFitBreatheCompletedDays", []));

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 6);
    const monthStart = new Date(today);
    monthStart.setDate(today.getDate() - 29);

    const weekDayKeys = new Set();
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      weekDayKeys.add(dayKey(d));
    }

    const monthDayKeys = new Set();
    for (let i = 0; i < 30; i++) {
      const d = new Date(monthStart);
      d.setDate(monthStart.getDate() + i);
      monthDayKeys.add(dayKey(d));
    }

    // --- Past Week (7 days) ---
    const weekWorkouts = workouts.filter((w) => weekDayKeys.has(dayKey(w.createdAt)));
    const weekFood = foodEntries.filter((f) => weekDayKeys.has(dayKey(f.createdAt)));
    const weekCardio = [...cardioDays].filter((d) => weekDayKeys.has(d)).length;
    const weekStretch = [...stretchDays].filter((d) => weekDayKeys.has(d)).length;
    const weekBreathe = [...breatheDays].filter((d) => weekDayKeys.has(d)).length;

    const muscleGroupSets = { Chest: 0, Back: 0, Shoulders: 0, Arms: 0, Legs: 0, Core: 0 };
    const weekWorkoutDays = new Set();
    let weekTotalVolume = 0;
    weekWorkouts.forEach((w) => {
      weekTotalVolume += Number(w.volume) || (Number(w.reps) || 0) * (Number(w.weight) || 0);
      weekWorkoutDays.add(dayKey(w.createdAt));
      const g = resolveMuscleGroup(w.exercise);
      muscleGroupSets[g] = (muscleGroupSets[g] || 0) + 1;
    });

    const foodDaysWeek = new Set();
    let weekCalTotal = 0;
    let weekProTotal = 0;
    weekFood.forEach((f) => {
      weekCalTotal += Number(f.calories) || 0;
      weekProTotal += Number(f.protein) || 0;
      foodDaysWeek.add(dayKey(f.createdAt));
    });
    const weekFoodDayCount = foodDaysWeek.size || 1;
    const avgDailyCalories = weekCalTotal / weekFoodDayCount;
    const avgDailyProtein = weekProTotal / weekFoodDayCount;

    const sortedWeights = [...weightEntries]
      .filter((w) => w.recordedAt || w.createdAt)
      .sort((a, b) => new Date(a.recordedAt || a.createdAt) - new Date(b.recordedAt || b.createdAt));
    const weekWeights = sortedWeights.filter((w) => weekDayKeys.has(dayKey(w.recordedAt || w.createdAt)));
    const weekWeightDelta = weekWeights.length >= 2
      ? Number(weekWeights[weekWeights.length - 1].weight) - Number(weekWeights[0].weight)
      : null;

    const workoutScore = Math.min(100, Math.round((weekWorkoutDays.size / 4) * 100));
    const cardioScore = Math.min(100, Math.round((weekCardio / 2) * 100));
    const mindScore = Math.min(100, Math.round(((weekStretch + weekBreathe) / 4) * 100));
    const weeklyScore = Math.round(workoutScore * 0.45 + cardioScore * 0.25 + mindScore * 0.3);

    state.weekMetrics = {
      workoutDaysCount: weekWorkoutDays.size,
      totalSets: weekWorkouts.length,
      totalVolume: weekTotalVolume,
      muscleGroupSets,
      avgDailyCalories,
      avgDailyProtein,
      cardioSessions: weekCardio,
      stretchSessions: weekStretch,
      breatheSessions: weekBreathe,
      weightDelta: weekWeightDelta,
      weeklyScore,
      microAnalysis: computeMicroAnalysis(weekFood, 7, profile?.gender),
    };

    // --- Past Month (30 days) ---
    const monthWorkouts = workouts.filter((w) => monthDayKeys.has(dayKey(w.createdAt)));
    const monthFood = foodEntries.filter((f) => monthDayKeys.has(dayKey(f.createdAt)));
    const monthCardio = [...cardioDays].filter((d) => monthDayKeys.has(d)).length;
    const monthStretch = [...stretchDays].filter((d) => monthDayKeys.has(d)).length;
    const monthBreathe = [...breatheDays].filter((d) => monthDayKeys.has(d)).length;

    const activeDays = new Set();
    let monthTotalVolume = 0;
    const weeklyVolumes = [0, 0, 0, 0];
    monthWorkouts.forEach((w) => {
      const vol = Number(w.volume) || (Number(w.reps) || 0) * (Number(w.weight) || 0);
      monthTotalVolume += vol;
      activeDays.add(dayKey(w.createdAt));
      const diffDays = Math.floor((today - new Date(w.createdAt)) / 86400000);
      if (diffDays >= 0 && diffDays < 7) weeklyVolumes[3] += vol;
      else if (diffDays >= 7 && diffDays < 14) weeklyVolumes[2] += vol;
      else if (diffDays >= 14 && diffDays < 21) weeklyVolumes[1] += vol;
      else if (diffDays >= 21 && diffDays < 30) weeklyVolumes[0] += vol;
    });
    cardioDays.forEach((d) => monthDayKeys.has(d) && activeDays.add(d));
    stretchDays.forEach((d) => monthDayKeys.has(d) && activeDays.add(d));
    breatheDays.forEach((d) => monthDayKeys.has(d) && activeDays.add(d));

    const foodDaysMonth = new Set();
    let monthCalTotal = 0;
    monthFood.forEach((f) => {
      monthCalTotal += Number(f.calories) || 0;
      foodDaysMonth.add(dayKey(f.createdAt));
    });

    const monthWeights = sortedWeights.filter((w) => monthDayKeys.has(dayKey(w.recordedAt || w.createdAt)));
    const startWeight = monthWeights.length ? Number(monthWeights[0].weight) : null;
    const latestWeight = monthWeights.length ? Number(monthWeights[monthWeights.length - 1].weight) : null;
    const netWeightChange = startWeight !== null && latestWeight !== null ? latestWeight - startWeight : null;

    state.monthMetrics = {
      activeDaysCount: activeDays.size,
      totalWorkouts: monthWorkouts.length,
      totalVolume: monthTotalVolume,
      weeklyVolumes,
      avgDailyCalories: monthCalTotal / (foodDaysMonth.size || 1),
      totalCardioDays: monthCardio,
      totalStretchDays: monthStretch,
      totalBreatheDays: monthBreathe,
      startWeight,
      latestWeight,
      netWeightChange,
      microAnalysis: computeMicroAnalysis(monthFood, 30, profile?.gender),
    };

    // --- Action Plan ---
    const sortedGroups = Object.entries(muscleGroupSets).sort((a, b) => a[1] - b[1]);
    const neglectedGroup = sortedGroups[0][0];
    const neglectedSets = sortedGroups[0][1];

    const protocols = {
      Legs: {
        title: "Lower Body Strength & Hypertrophy",
        desc: `Your leg volume was low this past week (${neglectedSets} sets). Prioritizing lower body builds balanced strength and boosts metabolic burn.`,
        exercises: ["Squat: 3 sets × 8–10 reps", "Romanian Deadlift: 3 sets × 10 reps", "Bulgarian Split Squat: 3 sets × 10 reps/side", "Calf Raise: 3 sets × 15 reps"],
      },
      Back: {
        title: "Posterior Chain & Pull Focus",
        desc: `Back volume lagged behind (${neglectedSets} sets). Strengthen lats, rhomboids, and rear delts for posture and pulling power.`,
        exercises: ["Lat Pulldown / Pull-ups: 3 sets × 8–12 reps", "Barbell Row: 3 sets × 8–10 reps", "Seated Cable Row: 3 sets × 10–12 reps", "Face Pull: 3 sets × 15 reps"],
      },
      Chest: {
        title: "Upper Body Push & Chest Focus",
        desc: `Chest sets were low (${neglectedSets} sets). Focus on controlled pressing and full range of motion.`,
        exercises: ["Bench Press: 3 sets × 8–10 reps", "Incline Bench Press: 3 sets × 10 reps", "Chest Fly / Cable Crossover: 3 sets × 12–15 reps", "Push-up: 2 sets to near failure"],
      },
      Shoulders: {
        title: "Deltoid & Shoulder Stability",
        desc: `Shoulders received ${neglectedSets} sets this week. Balance overhead pressing with lateral and rear-delt work.`,
        exercises: ["Shoulder Press: 3 sets × 8–10 reps", "Lateral Raise: 3 sets × 12–15 reps", "Rear Delt Fly: 3 sets × 12–15 reps", "Barbell Shrug: 3 sets × 12 reps"],
      },
      Arms: {
        title: "Biceps & Triceps Accessory Focus",
        desc: `Direct arm work was light (${neglectedSets} sets). Pair superset curls and extensions to finish your next session.`,
        exercises: ["Biceps Curl: 3 sets × 10–12 reps", "Hammer Curl: 3 sets × 10–12 reps", "Tricep Pushdown: 3 sets × 12 reps", "Overhead Cable Extension: 3 sets × 12 reps"],
      },
      Core: {
        title: "Core Bracing & Stability",
        desc: `Core sets were minimal (${neglectedSets} sets). Add anti-rotation and flexion drills for trunk stability.`,
        exercises: ["Plank: 3 sets × 45–60 sec", "Hanging Leg Raise: 3 sets × 10–12 reps", "Russian Twist: 3 sets × 16 reps", "Dead Bug: 3 sets × 10 reps/side"],
      },
    };

    const calorieGoal = Number(profile?.calorieTarget) || 2100;
    const proteinGoal = Number(profile?.weight) ? Math.round(Number(profile.weight) * 1.6) : 110;

    state.actionPlan = {
      workout: protocols[neglectedGroup] || protocols.Legs,
      calorieGoal,
      proteinGoal,
      cardioAdvice: weekCardio < 2
        ? `You logged ${weekCardio} cardio session(s) this week. Aim for at least 2–3 sessions of 20–30 minutes.`
        : `Great cardio consistency (${weekCardio} sessions this week). Maintain 2–3 sessions to support heart health.`,
      recoveryAdvice: (weekStretch + weekBreathe) < 4
        ? "Add 10 minutes of post-workout stretching and 5 minutes of box breathing to speed up nervous-system recovery."
        : "Your stretching and breathing habits are strong—keep pairing mobility with heavy training days.",
      split: [
        "Day 1: Upper Body Push (Chest, Shoulders, Triceps)",
        "Day 2: Lower Body Strength (Quads, Hamstrings, Calves) + Core",
        "Day 3: Active Recovery (Cardio + Stretching + Breathing)",
        "Day 4: Upper Body Pull (Back, Traps, Biceps)",
        "Day 5: Full Body Conditioning & Mobility",
      ],
    };
  }

  function renderMicroSection(summary, periodTitle, filter) {
    const items = filter === "all"
      ? [...summary.items].sort((a, b) => (a.isDeficient === b.isDeficient ? a.percentFulfilled - b.percentFulfilled : a.isDeficient ? -1 : 1))
      : filter === "vitamins"
      ? [...summary.vitamins].sort((a, b) => a.percentFulfilled - b.percentFulfilled)
      : filter === "minerals"
      ? [...summary.minerals].sort((a, b) => a.percentFulfilled - b.percentFulfilled)
      : summary.deficientItems;

    const listHtml = items.length === 0
      ? `<p style="margin:0;color:var(--ef-muted);font-size:0.86rem;">No deficiencies detected for this filter.</p>`
      : items.map((item) => {
          const pct = Math.round(item.percentFulfilled);
          const color = !item.isDeficient ? "#047857" : pct < 40 ? "#B42318" : "#D97706";
          const bg = !item.isDeficient ? "#D1FAE5" : pct < 40 ? "#FEE2E2" : "#FEF3C7";
          return `<div class="aiMicroItem${item.isDeficient ? " is-deficient" : ""}">
            <div class="aiMicroMain">
              <div class="aiMicroTop">
                <span class="aiMicroSymbol" style="background:${bg};color:${color};">${escapeHtml(item.def.shortSymbol)}</span>
                <div class="aiMicroInfo">
                  <strong>${escapeHtml(item.def.label)}</strong>
                  <span class="aiMicroBadge" style="background:${bg};color:${color};">${escapeHtml(item.severityLabel)}</span>
                  <span class="aiMicroCat">${escapeHtml(item.def.category)}</span>
                </div>
                <div class="aiMicroPercent">
                  <strong style="color:${color};">${pct}%</strong>
                  <small>${item.isDeficient ? "of required" : "target met"}</small>
                </div>
              </div>
              <div class="aiBarTrack"><div class="aiBarFill" style="width:${Math.min(100, pct)}%;background:${color};"></div></div>
              <div class="aiMicroMetrics">
                <span>Daily avg: ${formatMicroAmount(item.consumedDailyAvg)} / ${formatMicroAmount(item.targetDaily)} ${escapeHtml(item.def.unit)}</span>
                <strong style="color:${item.isDeficient ? "#B42318" : "#047857"};">${item.isDeficient ? `Deficit: -${formatMicroAmount(item.deficitTotal)} ${escapeHtml(item.def.unit)}` : "On target"}</strong>
              </div>
            </div>
            <div class="aiMicroSources">
              <strong>${item.isDeficient ? "Top Food Sources to Fix Deficit:" : "Dietary Food Sources:"}</strong> ${escapeHtml(item.def.suggestions)}
            </div>
          </div>`;
        }).join("");

    return `<div class="aiCard">
      <div class="aiCardHeader">
        <h3 class="aiCardTitle"><i class="fa-solid fa-seedling"></i> Micronutrient Deficiency Analysis</h3>
        <span class="aiCardMeta">${escapeHtml(periodTitle)} • ${summary.adequacyScore}% adequacy</span>
      </div>
      <div class="aiMicroFilters" data-micro-period="${periodTitle === "Past Week (7 Days)" ? "week" : "month"}">
        <button type="button" class="aiFilterBtn${filter === "deficient" ? " is-active" : ""}" data-filter="deficient">Deficient (${summary.deficientItems.length})</button>
        <button type="button" class="aiFilterBtn${filter === "all" ? " is-active" : ""}" data-filter="all">All (${summary.items.length})</button>
        <button type="button" class="aiFilterBtn${filter === "vitamins" ? " is-active" : ""}" data-filter="vitamins">Vitamins</button>
        <button type="button" class="aiFilterBtn${filter === "minerals" ? " is-active" : ""}" data-filter="minerals">Minerals</button>
      </div>
      <div class="aiMicroList">${listHtml}</div>
    </div>`;
  }

  function renderWeekTab() {
    const w = state.weekMetrics;
    const rating = w.weeklyScore >= 80 ? "Excellent Rhythm" : w.weeklyScore >= 50 ? "Consistent Progress" : "Kickstart Needed";
    const summary = w.workoutDaysCount === 0 && w.cardioSessions === 0 && w.avgDailyCalories === 0
      ? "You haven’t logged activities yet this week. Start today by completing a light workout or tracking your meals to unlock detailed trend insights."
      : `Over the past 7 days, you trained on ${w.workoutDaysCount} lifting day(s) and completed ${w.cardioSessions} cardio session(s). Total volume lifted was ${(w.totalVolume / 1000).toFixed(1)} tons${w.avgDailyCalories > 0 ? `, averaging ${Math.round(w.avgDailyCalories)} kcal and ${Math.round(w.avgDailyProtein)}g protein per day.` : "."}`;

    const maxSets = Math.max(1, ...Object.values(w.muscleGroupSets));
    const totalSets = Object.values(w.muscleGroupSets).reduce((a, b) => a + b, 0);

    const muscleBars = Object.entries(w.muscleGroupSets).map(([group, sets]) => {
      const pct = Math.round((sets / maxSets) * 100);
      return `<div class="aiBarRow">
        <span class="aiBarLabel">${escapeHtml(group)}</span>
        <div class="aiBarTrack"><div class="aiBarFill${sets === 0 ? " is-zero" : ""}" style="width:${sets === 0 ? 4 : pct}%;"></div></div>
        <span class="aiBarCount${sets === 0 ? " is-zero" : ""}">${sets} sets</span>
      </div>`;
    }).join("");

    const weightText = w.weightDelta === null
      ? "Log weight twice this week to track trend."
      : w.weightDelta === 0
      ? "Weight remained steady over 7 days."
      : w.weightDelta < 0
      ? `Net loss of ${Math.abs(w.weightDelta).toFixed(1)} kg this week.`
      : `Net gain of +${w.weightDelta.toFixed(1)} kg this week.`;

    document.getElementById("tab-week").innerHTML = `
      <div class="aiHeroCard">
        <div class="aiHeroTop">
          <div>
            <span class="aiHeroBadge">Weekly Health Rhythm</span>
            <h2 class="aiHeroRating">${rating}</h2>
          </div>
          <div class="aiHeroScore">${w.weeklyScore}%</div>
        </div>
        <p class="aiHeroSummary">${escapeHtml(summary)}</p>
      </div>

      <div class="aiSectionHeading">
        <h2>Weekly Performance Metrics</h2>
        <span>Last 7 Days</span>
      </div>

      <div class="aiStatGrid">
        <div class="aiStatTile is-mint">
          <div class="aiStatTop"><i class="fa-solid fa-dumbbell"></i><span>Workouts</span></div>
          <div class="aiStatValue">${w.workoutDaysCount} Days</div>
          <div class="aiStatSub">${w.totalSets} sets • ${(w.totalVolume / 1000).toFixed(1)}t vol</div>
        </div>
        <div class="aiStatTile is-peach">
          <div class="aiStatTop"><i class="fa-solid fa-bowl-food"></i><span>Avg Calories</span></div>
          <div class="aiStatValue">${w.avgDailyCalories > 0 ? `${Math.round(w.avgDailyCalories)} kcal` : "Not logged"}</div>
          <div class="aiStatSub">${Math.round(w.avgDailyProtein)}g protein/day</div>
        </div>
        <div class="aiStatTile is-lavender">
          <div class="aiStatTop"><i class="fa-solid fa-person-running"></i><span>Cardio</span></div>
          <div class="aiStatValue">${w.cardioSessions} Sessions</div>
          <div class="aiStatSub">${w.cardioSessions >= 2 ? "Target reached" : "Goal: 2+ weekly"}</div>
        </div>
        <div class="aiStatTile is-mint">
          <div class="aiStatTop"><i class="fa-solid fa-person-walking"></i><span>Stretching</span></div>
          <div class="aiStatValue">${w.stretchSessions} Sessions</div>
          <div class="aiStatSub">Mobility &amp; flexibility</div>
        </div>
        <div class="aiStatTile is-peach">
          <div class="aiStatTop"><i class="fa-solid fa-wind"></i><span>Mind &amp; Breathe</span></div>
          <div class="aiStatValue">${w.breatheSessions} Sessions</div>
          <div class="aiStatSub">Parasympathetic reset</div>
        </div>
        <div class="aiStatTile is-lavender">
          <div class="aiStatTop"><i class="fa-solid fa-pills"></i><span>Micro Adequacy</span></div>
          <div class="aiStatValue">${w.microAnalysis.adequacyScore}%</div>
          <div class="aiStatSub">${w.microAnalysis.deficientItems.length} deficit(s)</div>
        </div>
      </div>

      <div class="aiCard">
        <div class="aiCardHeader">
          <h3 class="aiCardTitle"><i class="fa-solid fa-chart-pie"></i> Weekly Muscle Volume Balance</h3>
          <span class="aiCardMeta">${totalSets} Sets</span>
        </div>
        ${muscleBars}
      </div>

      ${renderMicroSection(w.microAnalysis, "Past Week (7 Days)", state.weekMicroFilter)}

      <div class="aiCard">
        <div class="aiWeightRow">
          <div class="aiWeightIcon"><i class="fa-solid fa-weight-scale"></i></div>
          <div style="flex:1;">
            <strong style="display:block;font-size:0.92rem;">7-Day Weight Trend</strong>
            <span style="font-size:0.82rem;color:var(--ef-muted);">${escapeHtml(weightText)}</span>
          </div>
        </div>
      </div>

      <div class="aiActionBanner">
        <div>
          <h3>See What You Must Do Next</h3>
          <p>AI has formulated your next workout, nutrition targets, and weekly split.</p>
        </div>
        <button type="button" class="aiActionBannerBtn" data-jump-tab="next">View Next Steps</button>
      </div>
    `;
  }

  function renderMonthTab() {
    const m = state.monthMetrics;
    const activePercent = Math.min(100, Math.round((m.activeDaysCount / 30) * 100));
    const tier = activePercent >= 70 ? "Elite Performer" : activePercent >= 45 ? "Consistent Mover" : "Building Rhythm";
    const maxVol = Math.max(1, ...m.weeklyVolumes);

    const volumeCols = m.weeklyVolumes.map((vol, idx) => {
      const heightPct = Math.max(8, Math.round((vol / maxVol) * 100));
      return `<div class="aiWeekCol">
        <strong>${(vol / 1000).toFixed(1)}t</strong>
        <div class="aiWeekBar" style="height:${heightPct}%;"></div>
        <span>Wk ${idx + 1}</span>
      </div>`;
    }).join("");

    document.getElementById("tab-month").innerHTML = `
      <div class="aiHeroCard">
        <div class="aiHeroTop">
          <div>
            <span class="aiHeroBadge">30-Day Activity Rate</span>
            <h2 class="aiHeroRating">${tier}</h2>
          </div>
          <div class="aiHeroScore">${m.activeDaysCount}/30</div>
        </div>
        <p class="aiHeroSummary">You stayed active on ${m.activeDaysCount} out of the last 30 days (${activePercent}% consistency), logging ${m.totalWorkouts} workout sets and ${(m.totalVolume / 1000).toFixed(1)} tons of total lifting volume.</p>
      </div>

      <div class="aiSectionHeading">
        <h2>30-Day Cumulative Totals</h2>
        <span>Past Month Overview</span>
      </div>

      <div class="aiStatGrid">
        <div class="aiStatTile is-mint">
          <div class="aiStatTop"><i class="fa-solid fa-dumbbell"></i><span>Total Sets</span></div>
          <div class="aiStatValue">${m.totalWorkouts}</div>
          <div class="aiStatSub">${(m.totalVolume / 1000).toFixed(1)}t total volume</div>
        </div>
        <div class="aiStatTile is-peach">
          <div class="aiStatTop"><i class="fa-solid fa-bowl-food"></i><span>Avg Daily Calories</span></div>
          <div class="aiStatValue">${m.avgDailyCalories > 0 ? `${Math.round(m.avgDailyCalories)} kcal` : "Not logged"}</div>
          <div class="aiStatSub">30-day food log average</div>
        </div>
        <div class="aiStatTile is-lavender">
          <div class="aiStatTop"><i class="fa-solid fa-person-running"></i><span>Cardio Days</span></div>
          <div class="aiStatValue">${m.totalCardioDays}</div>
          <div class="aiStatSub">Endurance sessions</div>
        </div>
        <div class="aiStatTile is-mint">
          <div class="aiStatTop"><i class="fa-solid fa-person-walking"></i><span>Stretching Days</span></div>
          <div class="aiStatValue">${m.totalStretchDays}</div>
          <div class="aiStatSub">Mobility sessions</div>
        </div>
        <div class="aiStatTile is-peach">
          <div class="aiStatTop"><i class="fa-solid fa-wind"></i><span>Mind &amp; Breathe</span></div>
          <div class="aiStatValue">${m.totalBreatheDays}</div>
          <div class="aiStatSub">Recovery sessions</div>
        </div>
        <div class="aiStatTile is-lavender">
          <div class="aiStatTop"><i class="fa-solid fa-seedling"></i><span>Micro Adequacy</span></div>
          <div class="aiStatValue">${m.microAnalysis.adequacyScore}%</div>
          <div class="aiStatSub">30-day RDA coverage</div>
        </div>
      </div>

      <div class="aiCard">
        <div class="aiCardHeader">
          <h3 class="aiCardTitle"><i class="fa-solid fa-chart-column"></i> 4-Week Volume Progression</h3>
          <span class="aiCardMeta">Tons Lifted</span>
        </div>
        <div class="aiVolumeBars">${volumeCols}</div>
      </div>

      <div class="aiCard">
        <div class="aiCardHeader">
          <h3 class="aiCardTitle"><i class="fa-solid fa-weight-scale"></i> 30-Day Weight Trajectory</h3>
        </div>
        <div class="aiWeightGrid">
          <div><strong>${m.startWeight !== null ? `${m.startWeight.toFixed(1)} kg` : "--"}</strong><span>Start Weight</span></div>
          <div><strong>${m.latestWeight !== null ? `${m.latestWeight.toFixed(1)} kg` : "--"}</strong><span>Latest Weight</span></div>
          <div><strong>${m.netWeightChange !== null ? `${m.netWeightChange > 0 ? "+" : ""}${m.netWeightChange.toFixed(1)} kg` : "--"}</strong><span>Net Change</span></div>
          <div><strong>${state.profile?.targetWeight ? `${state.profile.targetWeight} kg` : "--"}</strong><span>Target Weight</span></div>
        </div>
      </div>

      ${renderMicroSection(m.microAnalysis, "Past Month (30 Days)", state.monthMicroFilter)}
    `;
  }

  function renderNextTab() {
    const p = state.actionPlan;
    document.getElementById("tab-next").innerHTML = `
      <div class="aiHeroCard">
        <div class="aiHeroTop">
          <div>
            <span class="aiHeroBadge">AI Coach Prescription</span>
            <h2 class="aiHeroRating">Personalized Next Steps</h2>
          </div>
          <div class="aiHeroScore">ACTION</div>
        </div>
        <p class="aiHeroSummary">Based on your past week volume and past month consistency, here is your exact prescriptive roadmap for training, nutrition, cardio, and recovery.</p>
      </div>

      <div class="aiSectionHeading">
        <h2>1. Immediate Workout Focus</h2>
        <span>Next Gym / Home Session</span>
      </div>
      <div class="aiCard">
        <div class="aiCardHeader">
          <h3 class="aiCardTitle"><i class="fa-solid fa-dumbbell"></i> ${escapeHtml(p.workout.title)}</h3>
        </div>
        <p style="margin:0;color:var(--ef-ink);font-size:0.88rem;line-height:1.55;">${escapeHtml(p.workout.desc)}</p>
        <div class="aiProtocolBox">
          <strong>Suggested Exercise Protocol:</strong>
          <ul>${p.workout.exercises.map((ex) => `<li>${escapeHtml(ex)}</li>`).join("")}</ul>
        </div>
      </div>

      <div class="aiSectionHeading">
        <h2>2. Daily Calorie &amp; Protein Targets</h2>
        <span>Nutrition Prescription</span>
      </div>
      <div class="aiStatGrid">
        <div class="aiStatTile is-mint">
          <div class="aiStatTop"><i class="fa-solid fa-fire"></i><span>Calorie Target</span></div>
          <div class="aiStatValue">${p.calorieGoal} kcal</div>
          <div class="aiStatSub">Daily energy goal</div>
        </div>
        <div class="aiStatTile is-peach">
          <div class="aiStatTop"><i class="fa-solid fa-drumstick-bite"></i><span>Protein Target</span></div>
          <div class="aiStatValue">${p.proteinGoal} g</div>
          <div class="aiStatSub">Muscle repair &amp; satiety</div>
        </div>
        <div class="aiStatTile is-lavender">
          <div class="aiStatTop"><i class="fa-solid fa-seedling"></i><span>Micronutrients</span></div>
          <div class="aiStatValue">${state.weekMetrics.microAnalysis.deficientItems.length} Deficits</div>
          <div class="aiStatSub">Prioritize whole foods</div>
        </div>
      </div>

      <div class="aiSectionHeading">
        <h2>3. Cardio, Mobility &amp; Recovery</h2>
        <span>Weekly Balance</span>
      </div>
      <div class="aiCard">
        <p style="margin:0 0 10px;font-size:0.88rem;line-height:1.55;"><strong>Cardio:</strong> ${escapeHtml(p.cardioAdvice)}</p>
        <p style="margin:0;font-size:0.88rem;line-height:1.55;"><strong>Recovery:</strong> ${escapeHtml(p.recoveryAdvice)}</p>
      </div>

      <div class="aiSectionHeading">
        <h2>4. Recommended Weekly Training Split</h2>
        <span>Structured Rhythm</span>
      </div>
      <div class="aiCard">
        <div class="aiProtocolBox" style="margin-top:0;">
          <ul>${p.split.map((day) => `<li>${escapeHtml(day)}</li>`).join("")}</ul>
        </div>
      </div>
    `;
  }

  function renderAll() {
    renderWeekTab();
    renderMonthTab();
    renderNextTab();
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".aiTabBtn").forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".aiTabPanel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `tab-${tabName}`);
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    document.querySelectorAll(".aiTabBtn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelector(".aiPage").addEventListener("click", (event) => {
      const jumpBtn = event.target.closest("[data-jump-tab]");
      if (jumpBtn) {
        switchTab(jumpBtn.dataset.jumpTab);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const filterBtn = event.target.closest(".aiFilterBtn");
      if (filterBtn) {
        const period = filterBtn.closest("[data-micro-period]")?.dataset.microPeriod;
        if (period === "week") {
          state.weekMicroFilter = filterBtn.dataset.filter;
          renderWeekTab();
        } else if (period === "month") {
          state.monthMicroFilter = filterBtn.dataset.filter;
          renderMonthTab();
        }
      }
    });

    document.getElementById("refreshAnalysisBtn").addEventListener("click", async () => {
      await loadAndCompute();
      renderAll();
    });

    await loadAndCompute();
    renderAll();
  });
})();
