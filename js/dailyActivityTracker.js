const DAILY_ACTIVITY_TRACKERS = [
  {
    id: "calorie",
    label: "Calorie tracker",
    database: "elateFitNutritionDB",
    store: "foodEntries",
    dateField: "createdAt",
  },
  {
    id: "workout",
    label: "Workout tracker",
    database: "elateFitWorkoutDB",
    store: "workouts",
    dateField: "createdAt",
  },
  {
    id: "cardio",
    label: "Cardio",
    storageKey: "elateFitCardioCompletedDays",
  },
  {
    id: "stretch",
    label: "Stretch",
    storageKey: "elateFitStretchCompletedDays",
  },
  {
    id: "breathe",
    label: "Breathe",
    storageKey: "elateFitBreatheCompletedDays",
  },
];

function localDayKey(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function openExistingDatabase(databaseName) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName);
    let wasMissing = false;

    request.onupgradeneeded = (event) => {
      if (event.oldVersion !== 0) return;
      wasMissing = true;
      event.target.transaction.abort();
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      if (wasMissing && request.error?.name === "AbortError") {
        resolve(null);
        return;
      }
      reject(request.error || new Error(`Unable to open ${databaseName}.`));
    };
    request.onblocked = () => reject(new Error(`${databaseName} is blocked.`));
  });
}

async function readActivityEntries(databaseName, storeName) {
  const database = await openExistingDatabase(databaseName);
  if (!database) return [];

  if (!database.objectStoreNames.contains(storeName)) {
    database.close();
    return [];
  }

  return new Promise((resolve, reject) => {
    try {
      const request = database
        .transaction(storeName, "readonly")
        .objectStore(storeName)
        .getAll();
      request.onsuccess = () => {
        const entries = request.result || [];
        database.close();
        resolve(entries);
      };
      request.onerror = () => {
        database.close();
        reject(request.error || new Error(`Unable to read ${storeName}.`));
      };
    } catch (error) {
      database.close();
      reject(error);
    }
  });
}

async function hasActivityForToday(tracker, today) {
  if (tracker.storageKey) {
    const storedDays = JSON.parse(localStorage.getItem(tracker.storageKey) || "[]");
    if (!Array.isArray(storedDays)) {
      throw new TypeError(`${tracker.label} completion data is invalid.`);
    }
    return storedDays.includes(today);
  }

  const entries = await readActivityEntries(tracker.database, tracker.store);
  return entries.some(
    (entry) =>
      entry[tracker.dateField] &&
      localDayKey(entry[tracker.dateField]) === today,
  );
}

function setTrackerStatus(trackerId, completed, unavailable = false) {
  const items = [
    document.querySelector(`.quickNav a[data-tracker="${trackerId}"]`),
    document.querySelector(`.efTaskItem[data-snapshot-task="${trackerId}"]`),
  ].filter(Boolean);
  if (!items.length) return;

  const label = DAILY_ACTIVITY_TRACKERS.find(
    (tracker) => tracker.id === trackerId,
  )?.label;

  items.forEach((item) => {
    item.classList.toggle("is-complete", completed);
    item.classList.toggle("is-unavailable", unavailable);
    if (label) {
      item.setAttribute(
        "aria-label",
        unavailable
          ? `${label}, today's status is unavailable`
          : `${label}, ${completed ? "completed" : "not completed"} today`,
      );
    }
  });
}

function renderSnapshotHeaderAndFasting() {
  const now = new Date();
  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const dateBadge = document.getElementById("snapshotDateBadge");
  if (dateBadge) {
    dateBadge.textContent = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]}`;
  }

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = now.getDate();
  let targetDate;
  if (d <= 13) {
    targetDate = new Date(now.getFullYear(), now.getMonth(), 13);
  } else if (d <= 28) {
    targetDate = new Date(now.getFullYear(), now.getMonth(), 28);
  } else {
    targetDate = new Date(now.getFullYear(), now.getMonth() + 1, 13);
  }

  const daysAway = Math.round((targetDate - todayMidnight) / 86400000);
  const isTodayFasting = daysAway === 0;
  const targetStr = isTodayFasting
    ? `Today (${targetDate.getDate()} ${monthsShort[targetDate.getMonth()]})`
    : `${targetDate.getDate()} ${monthsShort[targetDate.getMonth()]}`;

  const fastingDateEl = document.getElementById("snapshotFastingDate");
  const fastingBadgeEl = document.getElementById("snapshotFastingBadge");
  const fastingCountdownEl = document.getElementById("snapshotFastingCountdown");
  if (fastingDateEl) {
    fastingDateEl.textContent = `${targetStr} (13th & 28th)`;
  }
  if (fastingBadgeEl) {
    fastingBadgeEl.classList.toggle("is-today", isTodayFasting);
    const icon = fastingBadgeEl.querySelector("i");
    if (icon) {
      icon.className = isTodayFasting ? "fa-solid fa-bolt" : "fa-regular fa-clock";
    }
  }
  if (fastingCountdownEl) {
    fastingCountdownEl.textContent = isTodayFasting
      ? "TODAY!"
      : `${daysAway} ${daysAway === 1 ? "day" : "days"} left`;
  }
}

async function refreshSnapshotMacros(today) {
  const calEl = document.getElementById("snapshotCaloriesValue");
  const proEl = document.getElementById("snapshotProteinValue");
  if (!calEl && !proEl) return;

  try {
    const entries = await readActivityEntries("elateFitNutritionDB", "foodEntries");
    let calories = 0;
    let protein = 0;
    entries.forEach((entry) => {
      if (entry.createdAt && localDayKey(entry.createdAt) === today) {
        calories += Number(entry.calories) || 0;
        protein += Number(entry.protein) || 0;
      }
    });
    if (calEl) calEl.textContent = `${Math.round(calories)} kcal`;
    if (proEl) proEl.textContent = `${Math.round(protein)} g`;
  } catch (error) {
    console.error("Unable to compute today's snapshot macros:", error);
  }
}

async function refreshDailyActivityTracker() {
  renderSnapshotHeaderAndFasting();
  const today = localDayKey(new Date());
  const results = await Promise.allSettled([
    ...DAILY_ACTIVITY_TRACKERS.map((tracker) =>
      hasActivityForToday(tracker, today),
    ),
    refreshSnapshotMacros(today),
  ]);
  const failedTrackers = [];

  DAILY_ACTIVITY_TRACKERS.forEach((tracker, index) => {
    const result = results[index];
    if (result.status === "fulfilled") {
      setTrackerStatus(tracker.id, result.value);
      return;
    }
    console.error(`Unable to check ${tracker.label} activity:`, result.reason);
    setTrackerStatus(tracker.id, false, true);
    failedTrackers.push(tracker.label);
  });

  if (failedTrackers.length) {
    console.error(
      `Could not check today's status for ${failedTrackers.join(", ")}.`,
    );
  }
}

document.addEventListener("DOMContentLoaded", refreshDailyActivityTracker);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshDailyActivityTracker();
});
window.addEventListener("focus", refreshDailyActivityTracker);
