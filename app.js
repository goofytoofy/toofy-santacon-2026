(() => {
  "use strict";

  const ACTIONS = [
    { key: "finish_drink", label: "Finish a drink", points: 2 },
    { key: "split_g", label: "Split the G", points: 1 },
    { key: "take_shot", label: "Take a shot", points: 3 },
    { key: "buy_drink", label: "Buy someone a drink", points: 2 },
    { key: "smoke_cig", label: "Smoke a cig", points: 1 },
    { key: "phone_number", label: "Get a phone number", points: 6 },
    { key: "make_out", label: "Make out w someone", points: 8 },
    { key: "drunk_text", label: "Send a drunk text", points: 4 },
    { key: "let_snow", label: "Let it snow", points: 7 },
    { key: "puke", label: "Puke", points: -5 },
    { key: "slip_trip_fall", label: "Slip trip or fall", points: -3 },
    { key: "altercation", label: "Altercation", points: -7 }
  ];

  const $ = (id) => document.getElementById(id);
  const joinForm = $("join-form");
  const nameInput = $("name-input");
  const joinMessage = $("join-message");
  const memberPanel = $("member-panel");
  const myName = $("my-name");
  const removeButton = $("remove-button");
  const actionsSection = $("actions-section");
  const actionsGrid = $("actions-grid");
  const actionMessage = $("action-message");
  const leaderboard = $("leaderboard");

  let supabaseClient;
  let currentUser = null;
  let myParticipant = null;
  let participants = [];
  let busy = false;
  let realtimeChannel = null;

  function showMessage(target, message, isError = false) {
    target.textContent = message || "";
    target.style.color = isError ? "#8f211d" : "#245b31";
  }

  function setBusy(value) {
    busy = value;
    joinForm.querySelector("button").disabled = value;
    removeButton.disabled = value;
    actionsGrid.querySelectorAll("button").forEach((button) => {
      button.disabled = value;
    });
  }

  function normalizeName(value) {
    return value.trim().replace(/\s+/g, " ");
  }

  function nameLength(value) {
    return Array.from(value).length;
  }

  async function initialize() {
    const url = window.TOOFY_SUPABASE_URL;
    const key = window.TOOFY_SUPABASE_ANON_KEY;

    if (!url || !key || url.includes("YOUR_SUPABASE") || key.includes("YOUR_SUPABASE")) {
      showMessage(joinMessage, "The website still needs its Supabase URL and anon key in config.js.", true);
      joinForm.querySelector("button").disabled = true;
      return;
    }
    if (!window.supabase || !window.supabase.createClient) {
      showMessage(joinMessage, "The Supabase library did not load. Check your internet connection and refresh.", true);
      return;
    }

    supabaseClient = window.supabase.createClient(url, key);
    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError) {
      showMessage(joinMessage, "Couldn't connect to the shared list. Refresh and try again.", true);
      return;
    }

    if (sessionData.session) {
      currentUser = sessionData.session.user;
    } else {
      const { data, error } = await supabaseClient.auth.signInAnonymously();
      if (error) {
        showMessage(joinMessage, "Anonymous sign-in isn't enabled in Supabase yet. Enable it in Authentication settings, then refresh.", true);
        return;
      }
      currentUser = data.user;
    }

    await refreshParticipants();
    subscribeToChanges();

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (session?.user) currentUser = session.user;
    });
  }

  async function refreshParticipants() {
    const { data, error } = await supabaseClient
      .from("participants")
      .select("id,name,score")
      .order("created_at", { ascending: true });

    if (error) {
      showMessage(joinMessage, "Couldn't load Santa's list. Check the Supabase setup and refresh.", true);
      console.error(error);
      return;
    }

    participants = data || [];
    myParticipant = participants.find((person) => person.id === currentUser.id) || null;
    render();
  }

  function subscribeToChanges() {
    if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel);
    realtimeChannel = supabaseClient
      .channel("public-participants-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "participants" }, () => {
        refreshParticipants();
      })
      .subscribe();
  }

  function render() {
    renderLeaderboard();
    if (myParticipant) {
      joinForm.hidden = true;
      memberPanel.hidden = false;
      myName.textContent = myParticipant.name;
      actionsSection.hidden = false;
      renderActions();
    } else {
      joinForm.hidden = false;
      memberPanel.hidden = true;
      actionsSection.hidden = true;
    }
  }

  function renderLeaderboard() {
    leaderboard.replaceChildren();
    if (!participants.length) return;

    const sorted = [...participants].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const scores = sorted.map((person) => person.score);
    const maxScore = Math.max(...scores);
    const minScore = Math.min(...scores);

    // A linear mapping makes vertical distance proportional to score difference.
    // Tied scores are grouped at exactly the same vertical coordinate.
    const groups = [];
    for (const person of sorted) {
      let group = groups.find((entry) => entry.score === person.score);
      if (!group) {
        group = { score: person.score, people: [] };
        groups.push(group);
      }
      group.people.push(person);
    }

    groups.forEach((group) => {
      const y = maxScore === minScore
        ? 50
        : 8 + ((maxScore - group.score) / (maxScore - minScore)) * 84;

      if (group.people.length === 1) {
        const person = group.people[0];
        const chip = makeNameChip(person);
        chip.style.top = `${y}%`;
        leaderboard.appendChild(chip);
      } else {
        const tie = document.createElement("div");
        tie.className = "tie-group";
        tie.style.top = `${y}%`;
        group.people.forEach((person) => tie.appendChild(makeNameChip(person, true)));
        leaderboard.appendChild(tie);
      }
    });
  }

  function makeNameChip(person, isTie = false) {
    const chip = document.createElement("div");
    chip.className = "participant" + (person.id === currentUser.id ? " me" : "") + (isTie ? " tie" : "");
    chip.textContent = person.name;
    if (person.id === currentUser.id) chip.setAttribute("aria-label", `${person.name}, your name`);
    return chip;
  }

  function renderActions() {
    actionsGrid.replaceChildren();
    ACTIONS.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "action-button" + (action.points < 0 ? " negative" : "");
      button.innerHTML = `<span class="action-name"></span><span class="points"></span>`;
      button.querySelector(".action-name").textContent = action.label;
      button.querySelector(".points").textContent = `${action.points > 0 ? "+" : ""}${action.points}`;
      button.addEventListener("click", () => applyAction(action, button));
      actionsGrid.appendChild(button);
    });
  }

  joinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || !currentUser) return;

    const name = normalizeName(nameInput.value);
    if (!name || nameLength(name) > 15) {
      showMessage(joinMessage, "Please enter a name between 1 and 15 characters.", true);
      return;
    }

    setBusy(true);
    showMessage(joinMessage, "Adding you to Santa's list...");
    const { error } = await supabaseClient
      .from("participants")
      .insert({ id: currentUser.id, name, score: 0 });

    setBusy(false);
    if (error) {
      if (error.code === "23505") {
        showMessage(joinMessage, "That name is already on the list. Try another one.", true);
      } else if (error.code === "23503" || error.code === "23505") {
        showMessage(joinMessage, "Couldn't add that name. Refresh and try again.", true);
      } else {
        showMessage(joinMessage, error.message || "Couldn't add your name. Please try again.", true);
      }
      return;
    }

    nameInput.value = "";
    showMessage(joinMessage, "");
    await refreshParticipants();
  });

  removeButton.addEventListener("click", async () => {
    if (busy || !currentUser || !myParticipant) return;
    const confirmed = window.confirm(`Remove "${myParticipant.name}" from Santa's list? Your score will be lost.`);
    if (!confirmed) return;

    setBusy(true);
    const { error } = await supabaseClient
      .from("participants")
      .delete()
      .eq("id", currentUser.id);
    setBusy(false);

    if (error) {
      showMessage(actionMessage, "Couldn't remove your name. Please try again.", true);
      return;
    }
    myParticipant = null;
    showMessage(joinMessage, "Your name was removed. You can join again with a fresh score.");
    await refreshParticipants();
  });

  async function applyAction(action, button) {
    if (busy || !myParticipant) return;
    setBusy(true);
    showMessage(actionMessage, `${action.label}: ${action.points > 0 ? "+" : ""}${action.points} added.`);
    const { error } = await supabaseClient.rpc("apply_action", { p_action: action.key });
    setBusy(false);

    if (error) {
      showMessage(actionMessage, error.message || "Couldn't update your score. Try again.", true);
      return;
    }
    button.classList.add("clicked");
    window.setTimeout(() => button.classList.remove("clicked"), 220);
    await refreshParticipants();
  }

  initialize();
})();
