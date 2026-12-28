// ─── STATE ───
let currentLeague = 'nfl';
let selectedLegs = []; // Array of { eventId, market, selection, odds, label }

// ─── DOM REFERENCES ───
const gamesContainer = document.getElementById('games-container');
const legCountEl = document.getElementById('leg-count');
const combinedOddsEl = document.getElementById('combined-odds');
const potentialPayoutEl = document.getElementById('potential-payout');
const stakeInput = document.getElementById('stake-input');
const clearBtn = document.getElementById('clear-parlay');
const selectedLegsEl = document.getElementById('selected-legs');

// ─── LEAGUE TAB CLICK HANDLERS ───
document.querySelectorAll('.league-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.league-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentLeague = btn.dataset.league;
    selectedLegs = [];
    updateParlayBar();
    renderSelectedLegs();
    loadEvents();
  });
});

// ─── LOAD EVENTS FROM OUR SERVER ───
async function loadEvents() {
  gamesContainer.innerHTML = '<p class="loading">Loading games...</p>';

  try {
    const res = await fetch(`/api/events?league=${currentLeague}`);
    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      gamesContainer.innerHTML = '<p class="loading">No upcoming games found.</p>';
      return;
    }

    // Sort by date (soonest first)
    data.sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

    // Show only the next 10 games
    const games = data.slice(0, 10);
    renderGames(games);
  } catch (err) {
    console.error(err);
    gamesContainer.innerHTML = '<p class="loading">Error loading games. Check console.</p>';
  }
}

// ─── RENDER GAME CARDS ───
function renderGames(games) {
  gamesContainer.innerHTML = '';

  games.forEach(game => {
    const home = game.home_team || game.home || 'Home';
    const away = game.away_team || game.away || 'Away';
    const time = new Date(game.start_time).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });

    const card = document.createElement('div');
    card.className = 'game-card';
    card.innerHTML = `
      <div class="game-header">
        <span class="game-time">${time}</span>
      </div>
      <div class="game-teams">
        <span class="team away">${away}</span>
        <span class="team home">${home}</span>
      </div>
      <div class="odds-row" data-event-id="${game.id}">
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="moneyline" data-selection="away" data-odds="" data-label="${away} ML">
            ${away} ML
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="moneyline" data-selection="home" data-odds="" data-label="${home} ML">
            ${home} ML
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spread" data-selection="away" data-odds="" data-label="${away} Spread">
            ${away} Spread
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spread" data-selection="home" data-odds="" data-label="${home} Spread">
            ${home} Spread
          </button>
        </div>
      </div>
    `;

    // Attach click handlers to odds buttons
    card.querySelectorAll('.odds-btn').forEach(btn => {
      btn.addEventListener('click', () => selectLeg(btn, game));
    });

    gamesContainer.appendChild(card);
  });
}

// ─── SELECT A LEG ───
function selectLeg(btn, game) {
  const eventId = btn.closest('.odds-row').dataset.eventId;
  const market = btn.dataset.market;
  const selection = btn.dataset.selection;
  const label = btn.dataset.label;
  const odds = parseFloat(btn.dataset.odds) || 1.91; // default even odds if no real odds

  // Remove previously selected leg from same game (one leg per game)
  selectedLegs = selectedLegs.filter(l => l.eventId !== eventId);

  // Toggle: if already selected, remove it
  const alreadySelected = selectedLegs.find(l => l.eventId === eventId && l.market === market && l.selection === selection);
  if (alreadySelected) {
    selectedLegs = selectedLegs.filter(l => !(l.eventId === eventId && l.market === market && l.selection === selection));
    // Remove visual selection
    document.querySelectorAll(`.odds-row[data-event-id="${eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
  } else {
    selectedLegs.push({ eventId, market, selection, odds, label });
    // Update visual: highlight this button, unhighlight others in same game
    document.querySelectorAll(`.odds-row[data-event-id="${eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  }

  updateParlayBar();
  renderSelectedLegs();
}

// ─── UPDATE PARLAY BAR ───
function updateParlayBar() {
  legCountEl.textContent = `${selectedLegs.length} leg${selectedLegs.length !== 1 ? 's' : ''}`;

  if (selectedLegs.length === 0) {
    combinedOddsEl.textContent = '+0';
    potentialPayoutEl.textContent = '$0.00';
    return;
  }

  // Convert all to decimal odds and multiply
  let decimalProduct = 1;
  selectedLegs.forEach(leg => {
    decimalProduct *= leg.odds;
  });

  // Convert to American odds for display
  const american = decimalToAmerican(decimalProduct);
  combinedOddsEl.textContent = american;

  // Payout
  const stake = parseFloat(stakeInput.value) || 0;
  const payout = stake * decimalProduct;
  potentialPayoutEl.textContent = `$${payout.toFixed(2)}`;
}

// ─── CONVERT DECIMAL → AMERICAN ODDS ───
function decimalToAmerican(decimal) {
  if (decimal >= 2) {
    return `+${Math.round((decimal - 1) * 100)}`;
  } else {
    return `-${Math.round(100 / (decimal - 1))}`;
  }
}

// ─── RENDER SELECTED LEGS LIST ───
function renderSelectedLegs() {
  selectedLegsEl.innerHTML = '';
  selectedLegs.forEach((leg, i) => {
    const div = document.createElement('div');
    div.className = 'leg-item';
    div.innerHTML = `
      <span>${leg.label} (${decimalToAmerican(leg.odds)})</span>
      <span class="leg-remove" data-index="${i}">✕</span>
    `;
    div.querySelector('.leg-remove').addEventListener('click', () => {
      selectedLegs.splice(i, 1);
      updateParlayBar();
      renderSelectedLegs();
      // Remove visual highlight
      document.querySelectorAll(`.odds-row[data-event-id="${leg.eventId}"] .odds-btn`).forEach(b => b.classList.remove('selected'));
    });
    selectedLegsEl.appendChild(div);
  });
}

// ─── CLEAR PARLAY ───
clearBtn.addEventListener('click', () => {
  selectedLegs = [];
  updateParlayBar();
  renderSelectedLegs();
  document.querySelectorAll('.odds-btn').forEach(b => b.classList.remove('selected'));
});

// ─── STAKE INPUT CHANGE ───
stakeInput.addEventListener('input', updateParlayBar);

// ─── INITIAL LOAD ───
loadEvents();   