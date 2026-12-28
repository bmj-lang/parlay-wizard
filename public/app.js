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

// ─── LOAD EVENTS WITH ODDS FROM OUR SERVER ───
async function loadEvents() {
  gamesContainer.innerHTML = '<p class="loading">Loading games...</p>';

  try {
    const res = await fetch(`/api/events?league=${currentLeague}`);

    if (!res.ok) {
      const err = await res.json();
      gamesContainer.innerHTML = `<p class="loading">Error: ${err.error || res.status}</p>`;
      return;
    }

    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      gamesContainer.innerHTML = '<p class="loading">No upcoming games found for this league.</p>';
      return;
    }

    // Sort by date (soonest first)
    data.sort((a, b) => new Date(a.commence_time) - new Date(b.commence_time));

    // Show only the next 10 games
    const games = data.slice(0, 10);
    renderGames(games);
  } catch (err) {
    console.error(err);
    gamesContainer.innerHTML = '<p class="loading">Error loading games. Check browser console (F12).</p>';
  }
}   

// ─── RENDER GAME CARDS WITH REAL ODDS ───
function renderGames(games) {
  gamesContainer.innerHTML = '';

  games.forEach(game => {
    const home = game.home_team || 'Home';
    const away = game.away_team || 'Away';
    const time = new Date(game.commence_time).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });

    // ─── EXTRACT BEST ODDS ACROSS ALL BOOKS ───
    const odds = extractBestOdds(game);

    const card = document.createElement('div');
    card.className = 'game-card';
    card.innerHTML = `
      <div class="game-header">
        <span class="game-time">${time}</span>
        <span class="game-teams-label">${away} at ${home}</span>
      </div>
      <div class="odds-row" data-event-id="${game.id}">
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="h2h" data-selection="away"
            data-odds="${odds.awayML}" data-american="${odds.awayMLAmerican}"
            data-book="${odds.awayMLBook}"
            data-label="${away} ML">
            ${away}<br><strong>${odds.awayMLAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Moneyline</div>
          <button class="odds-btn" data-market="h2h" data-selection="home"
            data-odds="${odds.homeML}" data-american="${odds.homeMLAmerican}"
            data-book="${odds.homeMLBook}"
            data-label="${home} ML">
            ${home}<br><strong>${odds.homeMLAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="away"
            data-odds="${odds.awaySpread}" data-american="${odds.awaySpreadAmerican}"
            data-book="${odds.awaySpreadBook}"
            data-label="${away} Spread">
            ${away} ${odds.awaySpreadLine}<br><strong>${odds.awaySpreadAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Spread</div>
          <button class="odds-btn" data-market="spreads" data-selection="home"
            data-odds="${odds.homeSpread}" data-american="${odds.homeSpreadAmerican}"
            data-book="${odds.homeSpreadBook}"
            data-label="${home} Spread">
            ${home} ${odds.homeSpreadLine}<br><strong>${odds.homeSpreadAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="over"
            data-odds="${odds.overTotal}" data-american="${odds.overTotalAmerican}"
            data-book="${odds.overTotalBook}"
            data-label="Over ${odds.totalLine}">
            Over ${odds.totalLine}<br><strong>${odds.overTotalAmerican}</strong>
          </button>
        </div>
        <div class="odds-group">
          <div class="odds-group-label">Total</div>
          <button class="odds-btn" data-market="totals" data-selection="under"
            data-odds="${odds.underTotal}" data-american="${odds.underTotalAmerican}"
            data-book="${odds.underTotalBook}"
            data-label="Under ${odds.totalLine}">
            Under ${odds.totalLine}<br><strong>${odds.underTotalAmerican}</strong>
          </button>
        </div>
      </div>
    `;

    // Attach click handlers
    card.querySelectorAll('.odds-btn').forEach(btn => {
      btn.addEventListener('click', () => selectLeg(btn, game));
    });

    gamesContainer.appendChild(card);
  });
}   

// ─── EXTRACT BEST ODDS FROM PROPLINE BULK RESPONSE ───
// The response structure is:
// game.bookmakers[] → each has .key (book name) and .markets[]
// Each market has .key (e.g. "h2h", "spreads", "totals") and .outcomes[]
// Each outcome has: .name, .description (team/player), .price (american), .point (line)
function extractBestOdds(game) {
  const result = {
    awayML: 0, awayMLAmerican: 'N/A', awayMLBook: '',
    homeML: 0, homeMLAmerican: 'N/A', homeMLBook: '',
    awaySpread: 0, awaySpreadAmerican: 'N/A', awaySpreadBook: '', awaySpreadLine: '',
    homeSpread: 0, homeSpreadAmerican: 'N/A', homeSpreadBook: '', homeSpreadLine: '',
    overTotal: 0, overTotalAmerican: 'N/A', overTotalBook: '',
    underTotal: 0, underTotalAmerican: 'N/A', underTotalBook: '',
    totalLine: ''
  };

  const bookmakers = game.bookmakers || [];
  const home = game.home_team || '';
  const away = game.away_team || '';

  bookmakers.forEach(book => {
    const markets = book.markets || [];

    markets.forEach(market => {
      const outcomes = market.outcomes || [];

      if (market.key === 'h2h') {
        // Moneyline: find best (highest decimal) price for each team
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.description === away && decimal > result.awayML) {
            result.awayML = decimal;
            result.awayMLAmerican = formatAmerican(o.price);
            result.awayMLBook = book.title || book.key;
          }
          if (o.description === home && decimal > result.homeML) {
            result.homeML = decimal;
            result.homeMLAmerican = formatAmerican(o.price);
            result.homeMLBook = book.title || book.key;
          }
        });
      }

      if (market.key === 'spreads') {
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.description === away && decimal > result.awaySpread) {
            result.awaySpread = decimal;
            result.awaySpreadAmerican = formatAmerican(o.price);
            result.awaySpreadBook = book.title || book.key;
            result.awaySpreadLine = o.point !== undefined ? `${o.point}` : '';
          }
          if (o.description === home && decimal > result.homeSpread) {
            result.homeSpread = decimal;
            result.homeSpreadAmerican = formatAmerican(o.price);
            result.homeSpreadBook = book.title || book.key;
            result.homeSpreadLine = o.point !== undefined ? `${o.point}` : '';
          }
        });
      }

      if (market.key === 'totals') {
        outcomes.forEach(o => {
          const decimal = americanToDecimal(o.price);
          if (o.name === 'Over') {
            result.totalLine = o.point !== undefined ? o.point : '';
            if (decimal > result.overTotal) {
              result.overTotal = decimal;
              result.overTotalAmerican = formatAmerican(o.price);
              result.overTotalBook = book.title || book.key;
            }
          }
          if (o.name === 'Under') {
            result.totalLine = o.point !== undefined ? o.point : '';
            if (decimal > result.underTotal) {
              result.underTotal = decimal;
              result.underTotalAmerican = formatAmerican(o.price);
              result.underTotalBook = book.title || book.key;
            }
          }
        });
      }
    });
  });

  return result;
}

// ─── ODDS CONVERSION HELPERS ───
function americanToDecimal(american) {
  if (american >= 100) {
    return 1 + (american / 100);
  } else if (american <= -100) {
    return 1 + (100 / Math.abs(american));
  }
  return 2.0; // default even
}

function formatAmerican(american) {
  if (american > 0) return `+${american}`;
  return `${american}`;
}   

// ─── SELECT A LEG ───
function selectLeg(btn, game) {
  const eventId = btn.closest('.odds-row').dataset.eventId;
  const market = btn.dataset.market;
  const selection = btn.dataset.selection;
  const label = btn.dataset.label;
  const odds = parseFloat(btn.dataset.odds) || 1.91;   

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