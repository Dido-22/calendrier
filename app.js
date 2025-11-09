// =====================
// Config : codes autorisés
// =====================
const CODES_AUTORISES = ["CODE123", "CLIENT1", "TEST2025"];

// Disponibilités du code connecté
let disponibilites = [];
let codeAccesActif = null;

// Mois / année du calendrier
let currentMonth;
let currentYear;

document.addEventListener("DOMContentLoaded", () => {
  const loginScreen = document.getElementById("login-screen");
  const app = document.getElementById("app");
  const loginForm = document.getElementById("login-form");
  const loginError = document.getElementById("login-error");
  const currentCodeSpan = document.getElementById("current-code");
  const logoutBtn = document.getElementById("logout-btn");

  const dispoDateInput = document.getElementById("dispo-date");
  const dispoStartInput = document.getElementById("dispo-start");
  const dispoEndInput = document.getElementById("dispo-end");
  const availabilityForm = document.getElementById("availability-form");

  const prevMonthBtn = document.getElementById("prev-month");
  const nextMonthBtn = document.getElementById("next-month");

  const now = new Date();
  currentMonth = now.getMonth();
  currentYear = now.getFullYear();

  // premier rendu du calendrier
  construireCalendrier(currentYear, currentMonth);

  // LOGIN
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const codeSaisi = document
      .getElementById("access-code")
      .value.trim()
      .toUpperCase();

    if (CODES_AUTORISES.includes(codeSaisi)) {
      loginError.textContent = "";
      connecterAvecCode(codeSaisi, { loginScreen, app, currentCodeSpan });
    } else {
      loginError.textContent =
        "Code incorrect. Exemple de code valide : CODE123";
    }
  });

  // reconnexion auto
  const codeStocke = localStorage.getItem("codeAccesActif");
  if (codeStocke && CODES_AUTORISES.includes(codeStocke)) {
    connecterAvecCode(codeStocke, {
      loginScreen,
      app,
      currentCodeSpan,
    });
  }

  // logout
  logoutBtn.addEventListener("click", () => {
    codeAccesActif = null;
    disponibilites = [];
    localStorage.removeItem("codeAccesActif");
    rafraichirAffichageDisponibilites();
    construireCalendrier(currentYear, currentMonth);
    app.classList.add("hidden");
    loginScreen.classList.remove("hidden");
  });

  // navigation mois
  prevMonthBtn.addEventListener("click", () => {
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    construireCalendrier(currentYear, currentMonth);
  });

  nextMonthBtn.addEventListener("click", () => {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    construireCalendrier(currentYear, currentMonth);
  });

  // ajout de créneau
  availabilityForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const date = dispoDateInput.value;
    const start = dispoStartInput.value;
    const end = dispoEndInput.value;

    if (!date || !start || !end) {
      alert("Merci de remplir la date, l'heure de début et l'heure de fin.");
      return;
    }

    if (end <= start) {
      alert("L'heure de fin doit être après l'heure de début.");
      return;
    }

    const nouvelleDispo = { date, start, end };
    disponibilites.push(nouvelleDispo);
    sauvegarderDisponibilitesPourCode();

    rafraichirAffichageDisponibilites();
    construireCalendrier(currentYear, currentMonth);

    availabilityForm.reset();
  });
});

// =====================
// Connexion / chargement par code
// =====================

function connecterAvecCode(code, context) {
  const { loginScreen, app, currentCodeSpan } = context;
  codeAccesActif = code;
  currentCodeSpan.textContent = codeAccesActif;
  localStorage.setItem("codeAccesActif", codeAccesActif);

  chargerDisponibilitesPourCode(codeAccesActif);
  rafraichirAffichageDisponibilites();
  construireCalendrier(currentYear, currentMonth);

  loginScreen.classList.add("hidden");
  app.classList.remove("hidden");
}

// =====================
// Calendrier
// =====================

function construireCalendrier(year, month) {
  const monthLabel = document.getElementById("month-label");
  const grid = document.getElementById("calendar-grid");
  const dispoDateInput = document.getElementById("dispo-date");

  grid.innerHTML = "";

  const nomsMois = [
    "Janvier",
    "Février",
    "Mars",
    "Avril",
    "Mai",
    "Juin",
    "Juillet",
    "Août",
    "Septembre",
    "Octobre",
    "Novembre",
    "Décembre",
  ];
  monthLabel.textContent = `${nomsMois[month]} ${year}`;

  const firstDay = new Date(year, month, 1);
  const startWeekDay = (firstDay.getDay() + 6) % 7; // Lundi = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // cases vides
  for (let i = 0; i < startWeekDay; i++) {
    const cell = document.createElement("div");
    cell.className = "calendar-cell empty";
    grid.appendChild(cell);
  }

  const today = new Date();
  const todayStr = formatDateISO(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const dateSelectionnee = dispoDateInput.value; // si déjà remplie

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("div");
    cell.className = "calendar-cell";

    const dateStr = formatDateISO(year, month, day);
    cell.dataset.date = dateStr;
    cell.textContent = day;

    if (dateStr === todayStr) cell.classList.add("today");
    if (dateStr === dateSelectionnee) cell.classList.add("selected");

    if (disponibilites.some((d) => d.date === dateStr)) {
      cell.classList.add("has-availability");
    }

    cell.addEventListener("click", () => {
      // 1) remplir vraiment l'input date
      dispoDateInput.value = dateStr;

      // 2) enlever la sélection précédente
      document
        .querySelectorAll(".calendar-cell.selected")
        .forEach((c) => c.classList.remove("selected"));

      // 3) marquer ce jour comme sélectionné
      cell.classList.add("selected");
    });

    grid.appendChild(cell);
  }
}

function formatDateISO(year, monthZeroBased, day) {
  const m = String(monthZeroBased + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

// =====================
// Disponibilités par code
// =====================

function chargerDisponibilitesPourCode(code) {
  disponibilites = [];
  if (!code) return;
  const key = `disponibilites_${code}`;

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) disponibilites = parsed;
  } catch (e) {
    console.error("Erreur de lecture des disponibilités pour", code, e);
  }
}

function sauvegarderDisponibilitesPourCode() {
  if (!codeAccesActif) return;
  const key = `disponibilites_${codeAccesActif}`;
  try {
    localStorage.setItem(key, JSON.stringify(disponibilites));
  } catch (e) {
    console.error("Erreur de sauvegarde des disponibilités :", e);
  }
}

function rafraichirAffichageDisponibilites() {
  const list = document.getElementById("availability-list");
  if (!list) return;
  list.innerHTML = "";

  if (!disponibilites.length) {
    const li = document.createElement("li");
    li.textContent = "Aucun créneau pour l'instant.";
    li.style.justifyContent = "center";
    list.appendChild(li);
    return;
  }

  disponibilites.forEach((dispo, index) => {
    const li = document.createElement("li");

    const left = document.createElement("span");
    left.textContent = `${formatDateFr(dispo.date)} — ${dispo.start} à ${dispo.end}`;

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.textContent = "Suppr";
    delBtn.addEventListener("click", () => {
      disponibilites.splice(index, 1);
      sauvegarderDisponibilitesPourCode();
      rafraichirAffichageDisponibilites();
      construireCalendrier(currentYear, currentMonth);
    });

    li.appendChild(left);
    li.appendChild(delBtn);
    list.appendChild(li);
  });
}

function formatDateFr(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

// =====================
// Envoi vers n8n
// =====================

async function envoyerDisponibilites() {
  const statusEl = document.getElementById("send-status");

  if (!codeAccesActif) {
    statusEl.textContent =
      "Tu dois être connecté avec un code pour envoyer tes disponibilités.";
    statusEl.style.color = "#ff3b30";
    return;
  }

  if (!disponibilites.length) {
    statusEl.textContent =
      "Aucune disponibilité à envoyer. Ajoute au moins un créneau.";
    statusEl.style.color = "#ff3b30";
    return;
  }

  statusEl.textContent = "Envoi en cours…";
  statusEl.style.color = "#6b7280";

  try {
    const webhookUrl = "https://example.com/webhook-n8n"; // à remplacer

    const payload = {
      codeAcces: codeAccesActif,
      disponibilites,
      meta: {
        env: "dev",
        dateEnvoi: new Date().toISOString(),
      },
    };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error("HTTP " + res.status);

    statusEl.textContent = "Disponibilités envoyées ✅";
    statusEl.style.color = "#34c759";
  } catch (err) {
    console.error(err);
    statusEl.textContent =
      "Erreur lors de l'envoi. Vérifie l'URL du webhook n8n.";
    statusEl.style.color = "#ff3b30";
  }
}
