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

  await refreshActivityCalendar();
}

const CALENDAR_ACTIVITY_META = {
  workout: { label: "Workout", icon: "fa-dumbbell" },
  calorie: { label: "Calories", icon: "fa-bowl-food" },
  cardio: { label: "Cardio", icon: "fa-person-running" },
  breathe: { label: "Breathe", icon: "fa-wind" },
  stretch: { label: "Stretch", icon: "fa-person-walking" },
};
const CALENDAR_ACTIVITY_ORDER = ["workout", "calorie", "cardio", "breathe", "stretch"];

let calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calendarActivitiesByDay = new Map();
let selectedCalendarDayKey = null;
let cachedWorkoutEntries = [];
let cachedFoodEntries = [];
let chartMetric = "habits";
let chartDays = 7;
let latestChartPoints = [];

function addCalendarActivity(day, type) {
  if (!day) return;
  if (!calendarActivitiesByDay.has(day)) {
    calendarActivitiesByDay.set(day, new Set());
  }
  calendarActivitiesByDay.get(day).add(type);
}

async function loadCalendarActivities() {
  const nextMap = new Map();
  calendarActivitiesByDay = nextMap;

  const [workoutEntries, foodEntries] = await Promise.all([
    readActivityEntries("elateFitWorkoutDB", "workouts").catch(() => []),
    readActivityEntries("elateFitNutritionDB", "foodEntries").catch(() => []),
  ]);

  cachedWorkoutEntries = workoutEntries;
  cachedFoodEntries = foodEntries;

  workoutEntries.forEach((entry) => {
    if (entry.createdAt) addCalendarActivity(localDayKey(entry.createdAt), "workout");
  });
  foodEntries.forEach((entry) => {
    if (entry.createdAt) addCalendarActivity(localDayKey(entry.createdAt), "calorie");
  });

  [
    ["elateFitCardioCompletedDays", "cardio"],
    ["elateFitBreatheCompletedDays", "breathe"],
    ["elateFitStretchCompletedDays", "stretch"],
  ].forEach(([key, type]) => {
    try {
      const days = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(days)) {
        days.forEach((day) => addCalendarActivity(day, type));
      }
    } catch (_) {}
  });
}

function renderActivityCalendar() {
  const grid = document.getElementById("efCalendarGrid");
  const monthLabel = document.getElementById("efCalendarMonthLabel");
  if (!grid || !monthLabel) return;

  const year = calendarCursor.getFullYear();
  const month = calendarCursor.getMonth();
  monthLabel.textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(calendarCursor);

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = localDayKey(new Date());

  const cells = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push('<span class="efCalDay is-empty" aria-hidden="true"></span>');
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const set = calendarActivitiesByDay.get(key);
    const ordered = set ? CALENDAR_ACTIVITY_ORDER.filter((t) => set.has(t)) : [];
    const isToday = key === todayKey;
    const isSelected = key === selectedCalendarDayKey;

    let iconsHtml = "";
    if (ordered.length) {
      const visibleCount = ordered.length > 4 ? 3 : ordered.length;
      for (let i = 0; i < visibleCount; i++) {
        const meta = CALENDAR_ACTIVITY_META[ordered[i]];
        iconsHtml += `<i class="fa-solid ${meta.icon}" title="${meta.label}" aria-hidden="true"></i>`;
      }
      if (ordered.length > 4) {
        iconsHtml += `<span class="efCalDayMore">+${ordered.length - 3}</span>`;
      }
    }

    const summaryText = ordered.length
      ? ordered.map((t) => CALENDAR_ACTIVITY_META[t].label).join(", ")
      : "No activities logged";

    cells.push(
      `<button type="button" class="efCalDay${ordered.length ? " is-active" : ""}${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}" data-cal-day="${key}" aria-label="${key}: ${summaryText}">
        <span class="efCalDayNum">${day}</span>
        <span class="efCalDayIcons">${iconsHtml}</span>
      </button>`,
    );
  }

  grid.innerHTML = cells.join("");
}

async function refreshActivityCalendar() {
  if (!document.getElementById("efCalendarGrid")) return;
  await loadCalendarActivities();
  renderActivityCalendar();
  renderInsightsChart();
}

function buildInsightsSeries() {
  const today = new Date();
  const points = [];
  const calByDay = new Map();
  const proByDay = new Map();
  const volByDay = new Map();
  const setsByDay = new Map();

  cachedFoodEntries.forEach((entry) => {
    const k = entry.createdAt ? localDayKey(entry.createdAt) : "";
    if (!k) return;
    calByDay.set(k, (calByDay.get(k) || 0) + (Number(entry.calories) || 0));
    proByDay.set(k, (proByDay.get(k) || 0) + (Number(entry.protein) || 0));
  });

  cachedWorkoutEntries.forEach((entry) => {
    const k = entry.createdAt ? localDayKey(entry.createdAt) : "";
    if (!k) return;
    const vol = Number(entry.volume) || (Number(entry.reps) || 0) * (Number(entry.weight) || 0);
    volByDay.set(k, (volByDay.get(k) || 0) + vol);
    setsByDay.set(k, (setsByDay.get(k) || 0) + 1);
  });

  for (let offset = chartDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = localDayKey(d);
    const label = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d);
    const habits = calendarActivitiesByDay.get(key)?.size || 0;
    const calories = Math.round(calByDay.get(key) || 0);
    const protein = Math.round(proByDay.get(key) || 0);
    const volume = Math.round(volByDay.get(key) || 0);
    const sets = setsByDay.get(key) || 0;

    let value = habits;
    let secondary = 0;
    let tooltipText = `${label}: ${habits}/5 habits`;

    if (chartMetric === "nutrition") {
      value = calories;
      secondary = protein;
      tooltipText = `${label}: ${calories} kcal · ${protein}g protein`;
    } else if (chartMetric === "workout") {
      value = volume;
      secondary = sets;
      tooltipText = `${label}: ${volume} kg · ${sets} set${sets === 1 ? "" : "s"}`;
    }

    points.push({ key, label, value, secondary, tooltipText, x: 0, y: 0, barTop: 0, barW: 0 });
  }

  return points;
}

function updateChartSummary(points) {
  const s1L = document.getElementById("efChartStat1Label");
  const s1V = document.getElementById("efChartStat1Value");
  const s2L = document.getElementById("efChartStat2Label");
  const s2V = document.getElementById("efChartStat2Value");
  const s3L = document.getElementById("efChartStat3Label");
  const s3V = document.getElementById("efChartStat3Value");
  if (!s1L || !s1V) return;

  const activeDays = points.filter((p) => p.value > 0).length;
  const best = points.reduce((top, p) => (p.value > top.value ? p : top), points[0] || { value: 0, label: "--" });

  if (chartMetric === "habits") {
    const avg = (points.reduce((sum, p) => sum + p.value, 0) / Math.max(1, points.length)).toFixed(1);
    s1L.textContent = "Active days";
    s1V.textContent = `${activeDays} / ${points.length}`;
    s2L.textContent = "Daily avg habits";
    s2V.textContent = `${avg} / 5`;
    s3L.textContent = "Best day";
    s3V.textContent = best.value > 0 ? `${best.label} (${best.value}/5)` : "--";
  } else if (chartMetric === "nutrition") {
    const logged = points.filter((p) => p.value > 0);
    const avgCal = logged.length ? Math.round(logged.reduce((s, p) => s + p.value, 0) / logged.length) : 0;
    s1L.textContent = "Logged days";
    s1V.textContent = `${logged.length} / ${points.length}`;
    s2L.textContent = "Avg calories";
    s2V.textContent = `${avgCal} kcal`;
    s3L.textContent = "Peak intake";
    s3V.textContent = best.value > 0 ? `${best.label} (${best.value} kcal)` : "--";
  } else {
    const totalVol = points.reduce((s, p) => s + p.value, 0);
    s1L.textContent = "Training days";
    s1V.textContent = `${activeDays} / ${points.length}`;
    s2L.textContent = "Total volume";
    s2V.textContent = `${totalVol.toLocaleString()} kg`;
    s3L.textContent = "Heaviest day";
    s3V.textContent = best.value > 0 ? `${best.label} (${best.value} kg)` : "--";
  }
}

function renderInsightsChart() {
  const canvas = document.getElementById("efInsightsChart");
  if (!canvas) return;

  const points = buildInsightsSeries();
  latestChartPoints = points;
  updateChartSummary(points);

  const ctx = canvas.getContext("2d");
  const width = canvas.clientWidth || 600;
  const height = canvas.clientHeight || 240;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pad = { top: 18, right: 16, bottom: 32, left: 44 };
  const chartW = Math.max(40, width - pad.left - pad.right);
  const chartH = Math.max(40, height - pad.top - pad.bottom);

  const rawMax = Math.max(...points.map((p) => p.value), 0);
  const maxVal = chartMetric === "habits" ? 5 : Math.max(10, Math.ceil(rawMax * 1.15));

  ctx.font = "600 11px Segoe UI, sans-serif";
  ctx.textBaseline = "middle";

  // Horizontal dashed gridlines
  const ticks = chartMetric === "habits" ? 5 : 4;
  for (let i = 0; i <= ticks; i += 1) {
    const y = pad.top + chartH - (chartH * i) / ticks;
    ctx.save();
    ctx.strokeStyle = i === 0 ? "#DCE4DE" : "#E9EEE9";
    if (i > 0) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#718078";
    const tickLabel = Math.round((maxVal * i) / ticks);
    ctx.fillText(String(tickLabel), 6, y);
  }

  const stepX = chartW / Math.max(1, points.length);
  const barW = Math.min(34, Math.max(10, stepX * 0.54));

  points.forEach((p, idx) => {
    const cx = pad.left + stepX * idx + stepX / 2;
    const barH = p.value > 0 ? Math.max(6, (p.value / maxVal) * chartH) : 3;
    const topY = pad.top + chartH - barH;
    p.x = cx;
    p.y = topY;
    p.barTop = topY;
    p.barW = barW;

    const grad = ctx.createLinearGradient(0, topY, 0, pad.top + chartH);
    if (p.value === 0) {
      grad.addColorStop(0, "#E3EAE5");
      grad.addColorStop(1, "#E3EAE5");
    } else if (idx === points.length - 1) {
      grad.addColorStop(0, "#D8F29A");
      grad.addColorStop(1, "#1F6B5B");
    } else {
      grad.addColorStop(0, "#1F6B5B");
      grad.addColorStop(1, "#18231E");
    }

    ctx.fillStyle = grad;
    const rx = cx - barW / 2;
    const r = Math.min(8, barW / 2, barH / 2);
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(rx, topY, barW, barH, [r, r, 3, 3]);
    } else {
      ctx.rect(rx, topY, barW, barH);
    }
    ctx.fill();
  });

  // Smooth trend line overlay
  if (points.length > 1) {
    ctx.save();
    ctx.strokeStyle = "#18231E";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    points.forEach((p, idx) => {
      if (idx === 0) {
        ctx.moveTo(p.x, p.y);
      } else {
        const prev = points[idx - 1];
        const midX = (prev.x + p.x) / 2;
        ctx.bezierCurveTo(midX, prev.y, midX, p.y, p.x, p.y);
      }
    });
    ctx.stroke();
    ctx.restore();

    points.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, idx === points.length - 1 ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = idx === points.length - 1 ? "#D8F29A" : "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#18231E";
      ctx.stroke();
    });
  }

  // X-axis date labels
  const labelEvery = points.length > 10 ? (width < 480 ? 3 : 2) : (width < 360 ? 2 : 1);
  ctx.fillStyle = "#718078";
  ctx.textAlign = "center";
  points.forEach((p, idx) => {
    if (idx % labelEvery !== 0 && idx !== points.length - 1) return;
    ctx.fillText(p.label, p.x, height - 12);
  });
  ctx.textAlign = "left";
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".efChartPill").forEach((btn) => {
    btn.addEventListener("click", () => {
      chartMetric = btn.dataset.chartMetric;
      document.querySelectorAll(".efChartPill").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderInsightsChart();
    });
  });

  document.querySelectorAll(".efRangeBtn").forEach((btn) => {
    btn.addEventListener("click", () => {
      chartDays = Number(btn.dataset.chartDays) || 7;
      document.querySelectorAll(".efRangeBtn").forEach((b) => b.classList.toggle("is-active", b === btn));
      renderInsightsChart();
    });
  });

  const canvas = document.getElementById("efInsightsChart");
  const tooltip = document.getElementById("efChartTooltip");
  if (canvas && tooltip) {
    function showNearestTooltip(clientX) {
      if (!latestChartPoints.length) return;
      const rect = canvas.getBoundingClientRect();
      const relX = clientX - rect.left;
      let nearest = latestChartPoints[0];
      let minDist = Infinity;
      latestChartPoints.forEach((p) => {
        const d = Math.abs(p.x - relX);
        if (d < minDist) {
          minDist = d;
          nearest = p;
        }
      });
      tooltip.textContent = nearest.tooltipText;
      tooltip.style.left = `${Math.max(60, Math.min(rect.width - 60, nearest.x))}px`;
      tooltip.style.top = `${Math.max(28, nearest.y)}px`;
      tooltip.hidden = false;
    }

    canvas.addEventListener("pointermove", (e) => showNearestTooltip(e.clientX));
    canvas.addEventListener("click", (e) => showNearestTooltip(e.clientX));
    canvas.addEventListener("pointerleave", () => {
      tooltip.hidden = true;
    });
  }

  window.addEventListener("resize", renderInsightsChart);
});

document.addEventListener("DOMContentLoaded", () => {
  const prevBtn = document.getElementById("efCalendarPrevBtn");
  const nextBtn = document.getElementById("efCalendarNextBtn");
  const grid = document.getElementById("efCalendarGrid");
  const detailEl = document.getElementById("efCalendarDayDetail");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() - 1, 1);
      renderActivityCalendar();
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 1);
      renderActivityCalendar();
    });
  }
  if (grid && detailEl) {
    grid.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-cal-day]");
      if (!btn) return;
      selectedCalendarDayKey = btn.dataset.calDay;
      const set = calendarActivitiesByDay.get(selectedCalendarDayKey);
      const ordered = set ? CALENDAR_ACTIVITY_ORDER.filter((t) => set.has(t)) : [];
      detailEl.textContent = ordered.length
        ? `${selectedCalendarDayKey}: ${ordered.map((t) => CALENDAR_ACTIVITY_META[t].label).join(" • ")}`
        : `${selectedCalendarDayKey}: No activities logged.`;
      renderActivityCalendar();
    });
  }
});

document.addEventListener("DOMContentLoaded", refreshDailyActivityTracker);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshDailyActivityTracker();
});
window.addEventListener("focus", refreshDailyActivityTracker);
