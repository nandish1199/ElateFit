(function () {
  "use strict";

  const CHECKED_KEY = "elateFitGroceryCheckedItems";
  const CUSTOM_KEY = "elateFitGroceryCustomItems";

  const MICRO_DEFS = [
    { key: "vitaminA", label: "Vitamin A", rdaMale: 1000, rdaFemale: 840 },
    { key: "vitaminC", label: "Vitamin C", rdaMale: 80, rdaFemale: 65 },
    { key: "vitaminD", label: "Vitamin D", rdaMale: 15, rdaFemale: 15 },
    { key: "vitaminB12", label: "Vitamin B12", rdaMale: 2.2, rdaFemale: 2.2 },
    { key: "iron", label: "Iron", rdaMale: 19, rdaFemale: 29 },
    { key: "calcium", label: "Calcium", rdaMale: 1000, rdaFemale: 1000 },
    { key: "magnesium", label: "Magnesium", rdaMale: 440, rdaFemale: 370 },
    { key: "zinc", label: "Zinc", rdaMale: 17, rdaFemale: 13.2 },
    { key: "potassium", label: "Potassium", rdaMale: 3500, rdaFemale: 3500 },
  ];

  const BASE_CATALOG = [
    // Greens & Veggies
    { name: "Spinach (Palak)", category: "Greens & Veggies", qty: "2 bunches (500g)", nutrientKeys: ["vitaminA", "iron", "magnesium", "potassium", "vitaminC"], benefit: "Rich in iron, magnesium, vitamin A & potassium for cellular vitality" },
    { name: "Drumstick Leaves (Moringa)", category: "Greens & Veggies", qty: "1 bunch", nutrientKeys: ["vitaminA", "vitaminC", "calcium", "iron", "potassium"], benefit: "4x calcium and iron of milk and greens; supreme supergreen" },
    { name: "Carrots", category: "Greens & Veggies", qty: "500g", nutrientKeys: ["vitaminA", "potassium", "vitaminC"], benefit: "Packed with provitamin A (beta-carotene) for vision & immunity" },
    { name: "Broccoli", category: "Greens & Veggies", qty: "1 head (400g)", nutrientKeys: ["vitaminC", "potassium", "calcium"], benefit: "High in Vitamin C, calcium, and antioxidant glucosinolates" },
    { name: "Red & Green Bell Peppers", category: "Greens & Veggies", qty: "3-4 pieces (400g)", nutrientKeys: ["vitaminC", "vitaminA"], benefit: "Contains over 200% daily Vitamin C per cup to aid iron uptake" },
    { name: "Sweet Potatoes", category: "Greens & Veggies", qty: "500g", nutrientKeys: ["vitaminA", "potassium", "vitaminC"], benefit: "Slow-burning carbs packed with Vitamin A and potassium" },
    { name: "Fenugreek Leaves (Methi)", category: "Greens & Veggies", qty: "1 bunch", nutrientKeys: ["iron", "calcium", "vitaminA"], benefit: "Traditional greens rich in bioabsorbable iron and fiber" },
    { name: "Beetroot", category: "Greens & Veggies", qty: "500g", nutrientKeys: ["potassium", "iron", "vitaminC"], benefit: "High in dietary nitrates and iron for circulation and stamina" },

    // Seeds & Nuts
    { name: "Pumpkin Seeds", category: "Seeds & Nuts", qty: "200g pack", nutrientKeys: ["magnesium", "zinc", "iron"], benefit: "Highest natural source of calming magnesium and bioavailable zinc" },
    { name: "Sesame Seeds (Til)", category: "Seeds & Nuts", qty: "200g pack", nutrientKeys: ["calcium", "iron", "zinc", "magnesium"], benefit: "Plant powerhouse with dense calcium, iron, and zinc" },
    { name: "Almonds", category: "Seeds & Nuts", qty: "250g pack", nutrientKeys: ["magnesium", "calcium"], benefit: "Top whole-food source of magnesium and vitamin E" },
    { name: "Flaxseeds (Alsi)", category: "Seeds & Nuts", qty: "200g pack", nutrientKeys: ["magnesium", "potassium"], benefit: "Supreme source of ALA Omega-3s and magnesium" },

    // Fruits
    { name: "Amla / Guava", category: "Fruits", qty: "500g", nutrientKeys: ["vitaminC", "potassium"], benefit: "Richest natural Vitamin C sources for immunity and collagen" },
    { name: "Bananas", category: "Fruits", qty: "1 dozen", nutrientKeys: ["potassium", "magnesium"], benefit: "Quick electrolyte replenishment with potassium & magnesium" },
    { name: "Oranges", category: "Fruits", qty: "1 kg", nutrientKeys: ["vitaminC", "potassium", "calcium"], benefit: "Boosts iron absorption and daily Vitamin C intake" },
    { name: "Pomegranate", category: "Fruits", qty: "2-3 pieces", nutrientKeys: ["potassium", "vitaminC", "iron"], benefit: "Polyphenol-rich fruit supporting blood flow and recovery" },

    // Legumes & Grains
    { name: "Chickpeas (Kabuli / Kala Chana)", category: "Legumes & Grains", qty: "500g", nutrientKeys: ["iron", "zinc", "magnesium", "potassium"], benefit: "Plant protein staple packed with iron, zinc, and magnesium" },
    { name: "Finger Millet (Ragi)", category: "Legumes & Grains", qty: "1 kg", nutrientKeys: ["calcium", "iron", "magnesium"], benefit: "Unmatched plant source of calcium and slow-digesting carbs" },
    { name: "Rolled Oats", category: "Legumes & Grains", qty: "1 kg", nutrientKeys: ["magnesium", "zinc", "iron"], benefit: "Heart-healthy beta-glucan fiber plus steady mineral support" },
    { name: "Moong / Masoor Dal", category: "Legumes & Grains", qty: "1 kg", nutrientKeys: ["iron", "potassium", "zinc", "magnesium"], benefit: "Easy-to-digest lentils rich in protein and trace minerals" },

    // Dairy & Protein
    { name: "Curd / Greek Yogurt", category: "Dairy & Protein", qty: "1 kg", nutrientKeys: ["calcium", "vitaminB12", "zinc", "potassium"], benefit: "Probiotic dairy rich in bioavailable calcium and Vitamin B12" },
    { name: "Paneer / Tofu", category: "Dairy & Protein", qty: "400g", nutrientKeys: ["calcium", "vitaminB12", "zinc"], benefit: "High-protein staple supporting muscle repair and bone density" },
    { name: "Eggs / Fortified Milk", category: "Dairy & Protein", qty: "12 eggs / 2L", nutrientKeys: ["vitaminD", "vitaminB12", "vitaminA", "calcium", "zinc"], benefit: "Complete amino acid profile with Vitamin D, B12, and A" },
  ];

  const CATEGORIES = ["Priority", "All", "Greens & Veggies", "Seeds & Nuts", "Fruits", "Legumes & Grains", "Dairy & Protein"];

  let state = {
    profile: null,
    deficits: [],
    checkedIds: new Set(),
    customItems: [],
    displayItems: [],
    selectedCategory: "All",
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

  function showToast(message) {
    const toast = document.getElementById("groceryToast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.hidden = true;
    }, 3000);
  }

  async function loadData() {
    const [foodEntries, profiles] = await Promise.all([
      readAllFromStore("elateFitNutritionDB", "foodEntries"),
      readAllFromStore("elateFitUserProfileDB", "profiles"),
    ]);

    state.profile = profiles[0] || null;
    const isFemale = String(state.profile?.gender || "").toLowerCase() === "female";

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekKeys = new Set();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      weekKeys.add(dayKey(d));
    }

    const weekFood = foodEntries.filter((f) => weekKeys.has(dayKey(f.createdAt)));
    const totals = {};
    MICRO_DEFS.forEach((def) => {
      totals[def.key] = 0;
    });
    weekFood.forEach((entry) => {
      MICRO_DEFS.forEach((def) => {
        const val = Number(entry[def.key] ?? entry.micros?.[def.key] ?? 0);
        if (Number.isFinite(val)) totals[def.key] += val;
      });
    });

    state.deficits = MICRO_DEFS.map((def) => {
      const targetTotal = (isFemale ? def.rdaFemale : def.rdaMale) * 7;
      const pct = targetTotal > 0 ? (totals[def.key] / targetTotal) * 100 : 100;
      return {
        key: def.key,
        label: def.label,
        percentFulfilled: pct,
        severity: pct < 40 ? "severe" : pct < 70 ? "moderate" : "mild",
      };
    })
      .filter((item) => item.percentFulfilled < 80)
      .sort((a, b) => a.percentFulfilled - b.percentFulfilled);

    state.checkedIds = new Set(readLocalJson(CHECKED_KEY, []));
    state.customItems = readLocalJson(CUSTOM_KEY, []);

    buildDisplayItems();
    if (state.selectedCategory === "All" && state.displayItems.some((i) => i.isTargeted)) {
      state.selectedCategory = "Priority";
    }
  }

  function buildDisplayItems() {
    const deficitMap = new Map(state.deficits.map((d) => [d.key, d]));

    const catalogItems = BASE_CATALOG.map((raw) => {
      const matched = raw.nutrientKeys.filter((k) => deficitMap.has(k));
      let impactScore = 0;
      let hasSevere = false;
      matched.forEach((k) => {
        const d = deficitMap.get(k);
        if (d.severity === "severe") {
          hasSevere = true;
          impactScore += 3;
        } else if (d.severity === "moderate") {
          impactScore += 2;
        } else {
          impactScore += 1;
        }
      });
      return {
        id: `cat_${raw.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
        name: raw.name,
        category: raw.category,
        recommendedQty: raw.qty,
        benefit: raw.benefit,
        isCustom: false,
        isTargeted: matched.length > 0,
        targetedNutrientNames: matched.map((k) => deficitMap.get(k).label),
        hasSevereTarget: hasSevere,
        impactScore,
      };
    });

    const customMapped = state.customItems.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      recommendedQty: c.quantity || "1 unit",
      benefit: "Custom shopping item",
      isCustom: true,
      isTargeted: false,
      targetedNutrientNames: [],
      hasSevereTarget: false,
      impactScore: 0,
    }));

    const all = [...catalogItems, ...customMapped];
    all.sort((a, b) => {
      if (a.isTargeted !== b.isTargeted) return a.isTargeted ? -1 : 1;
      if (a.isTargeted && b.isTargeted) {
        if (a.impactScore !== b.impactScore) return b.impactScore - a.impactScore;
        if (a.hasSevereTarget !== b.hasSevereTarget) return a.hasSevereTarget ? -1 : 1;
        return b.targetedNutrientNames.length - a.targetedNutrientNames.length;
      }
      return a.name.localeCompare(b.name);
    });

    state.displayItems = all;
  }

  function saveChecked() {
    localStorage.setItem(CHECKED_KEY, JSON.stringify([...state.checkedIds]));
  }

  function saveCustom() {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.customItems));
  }

  function render() {
    // 1. Deficiency Summary Card
    const hasDeficits = state.deficits.length > 0;
    const severeCount = state.deficits.filter((d) => d.severity === "severe").length;
    const genderLabel = state.profile?.gender || "adult";

    document.getElementById("deficiencySummaryCard").innerHTML = `
      <div class="deficitTop">
        <div class="deficitIconBox${hasDeficits ? "" : " is-ok"}">
          <i class="fa-solid ${hasDeficits ? "fa-shield-heart" : "fa-circle-check"}"></i>
        </div>
        <div class="deficitCopy">
          <strong>${hasDeficits ? `Past Week Deficits: ${state.deficits.length} Targeted` : "RDA Targets Met: Maintenance Basket"}</strong>
          <span>${hasDeficits ? `${severeCount} severe deficit(s) prioritized for ${escapeHtml(genderLabel)} RDA.` : `Your past 7-day intake was optimal for ${escapeHtml(genderLabel)} RDA.`}</span>
        </div>
        <a href="aiAnalysis.html" class="reviewLink">Review <i class="fa-solid fa-chevron-right"></i></a>
      </div>
      ${hasDeficits ? `<div class="deficitTags">${state.deficits.slice(0, 8).map((d) => `<span class="deficitTag">${escapeHtml(d.label)}</span>`).join("")}</div>` : ""}
    `;

    // 2. Cart Progress
    const totalCount = state.displayItems.length;
    const checkedCount = state.displayItems.filter((i) => state.checkedIds.has(i.id)).length;
    const pct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
    document.getElementById("cartProgressText").textContent = `${checkedCount} of ${totalCount} items in cart`;
    document.getElementById("cartProgressFill").style.width = `${pct}%`;

    // 3. Category Chips
    const targetedCount = state.displayItems.filter((i) => i.isTargeted).length;
    document.getElementById("categoryChips").innerHTML = CATEGORIES.map((cat) => {
      const label = cat === "Priority" ? `Priority (${targetedCount})` : cat;
      return `<button type="button" class="categoryChip${state.selectedCategory === cat ? " is-active" : ""}" data-category="${escapeHtml(cat)}">${escapeHtml(label)}</button>`;
    }).join("");

    // 4. Filtered List (To Buy + In Cart)
    let filtered = state.displayItems;
    if (state.selectedCategory === "Priority") {
      filtered = state.displayItems.filter((i) => i.isTargeted);
    } else if (state.selectedCategory !== "All") {
      filtered = state.displayItems.filter((i) => i.category === state.selectedCategory);
    }

    const unchecked = filtered.filter((i) => !state.checkedIds.has(i.id));
    const checked = filtered.filter((i) => state.checkedIds.has(i.id));

    function renderTile(item, isChecked) {
      return `<div class="groceryTile${item.isTargeted ? " is-targeted" : ""}${isChecked ? " is-checked" : ""}">
        <button type="button" class="groceryCheckBtn" data-toggle-id="${escapeHtml(item.id)}" aria-label="Toggle ${escapeHtml(item.name)}">
          ${isChecked ? '<i class="fa-solid fa-check"></i>' : ""}
        </button>
        <div class="groceryTileBody">
          <div class="groceryTileTop">
            <span class="groceryTileName">${escapeHtml(item.name)}</span>
            <span class="groceryQtyBadge">${escapeHtml(item.recommendedQty)}</span>
          </div>
          <div class="groceryTileMeta">
            ${escapeHtml(item.category)}${item.isTargeted ? ` • <span class="grocerySolves">Solves: ${escapeHtml(item.targetedNutrientNames.join(", "))}</span>` : ""}
          </div>
          <p class="groceryBenefit">${escapeHtml(item.benefit)}</p>
        </div>
        ${item.isCustom ? `<button type="button" class="groceryDeleteBtn" data-delete-id="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.name)}"><i class="fa-solid fa-trash"></i></button>` : ""}
      </div>`;
    }

    const container = document.getElementById("groceryListContainer");
    if (!filtered.length) {
      container.innerHTML = `<div class="groceryCard"><p style="margin:0;color:var(--ef-muted);">No grocery items in this category.</p></div>`;
      return;
    }

    let html = "";
    if (unchecked.length) {
      html += `<div class="sectionBar"><h2>To Buy (${unchecked.length})</h2><span>Select item when added to cart</span></div>`;
      html += `<div class="groceryList">${unchecked.map((i) => renderTile(i, false)).join("")}</div>`;
    }
    if (checked.length) {
      html += `<div class="sectionBar"><h2>In Cart (${checked.length})</h2><span>Checked off items</span></div>`;
      html += `<div class="groceryList">${checked.map((i) => renderTile(i, true)).join("")}</div>`;
    }
    container.innerHTML = html;
  }

  async function copyCartToClipboard() {
    const inCart = state.displayItems.filter((i) => state.checkedIds.has(i.id));
    if (!inCart.length) {
      showToast("Your cart is empty! Check items to add them before copying.");
      return;
    }

    const lines = [`ELATEFIT IN-CART GROCERY LIST (${inCart.length} items)`];
    if (state.deficits.length) {
      lines.push(`Targeted Micronutrient Deficits: ${state.deficits.slice(0, 6).map((d) => d.label).join(", ")}`);
    }
    lines.push("----------------------------------------");
    const grouped = {};
    inCart.forEach((item) => {
      grouped[item.category] = grouped[item.category] || [];
      grouped[item.category].push(item);
    });
    Object.entries(grouped).forEach(([cat, items]) => {
      lines.push(`\n${cat.toUpperCase()}:`);
      items.forEach((item) => {
        const solves = item.isTargeted ? ` • Solves: ${item.targetedNutrientNames.join(", ")}` : "";
        lines.push(`✓ ${item.name} (${item.recommendedQty})${solves}`);
      });
    });

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast(`${inCart.length} in-cart item${inCart.length === 1 ? "" : "s"} copied to clipboard!`);
    } catch (_) {
      showToast("Cart ready — copy permissions unavailable in this browser context.");
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("categoryChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".categoryChip");
      if (!btn) return;
      state.selectedCategory = btn.dataset.category;
      render();
    });

    document.getElementById("groceryListContainer").addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-id]");
      if (toggleBtn) {
        const id = toggleBtn.dataset.toggleId;
        if (state.checkedIds.has(id)) state.checkedIds.delete(id);
        else state.checkedIds.add(id);
        saveChecked();
        render();
        return;
      }
      const delBtn = e.target.closest("[data-delete-id]");
      if (delBtn) {
        const id = delBtn.dataset.deleteId;
        state.customItems = state.customItems.filter((c) => c.id !== id);
        state.checkedIds.delete(id);
        saveCustom();
        saveChecked();
        buildDisplayItems();
        render();
      }
    });

    document.getElementById("clearCartBtn").addEventListener("click", () => {
      state.checkedIds.clear();
      saveChecked();
      render();
    });

    document.getElementById("copyCartBtn").addEventListener("click", copyCartToClipboard);

    const modal = document.getElementById("addItemModal");
    document.getElementById("openAddItemBtn").addEventListener("click", () => {
      modal.hidden = false;
      document.getElementById("customItemName").focus();
    });
    document.getElementById("closeAddItemBtn").addEventListener("click", () => {
      modal.hidden = true;
    });
    document.getElementById("addItemForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("customItemName").value.trim();
      const quantity = document.getElementById("customItemQty").value.trim() || "1 unit";
      const category = document.getElementById("customItemCategory").value;
      if (!name) return;
      state.customItems.push({
        id: `custom_${Date.now()}`,
        name,
        quantity,
        category,
      });
      saveCustom();
      buildDisplayItems();
      state.selectedCategory = "All";
      e.target.reset();
      modal.hidden = true;
      render();
      showToast(`${name} added to your grocery list.`);
    });

    await loadData();
    render();
  });
})();
