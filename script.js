// STATEs
const state = {
    rates: {},
    currencies: [],
    selectedCurrency: localStorage.getItem("birrWatchCurrency") || "USD",
    watchlist: JSON.parse(
        localStorage.getItem("birrWatchlist") || "[]"
    ),
    amount: "",
    result: null,
    loading: true,
    error: null,
    validationError: ""
};

// DOM REFERENCES


const currencySelect = document.querySelector("#currency");
const amountInput = document.querySelector("#amount");
const converterForm = document.querySelector("#converter-form");
const resultElement = document.querySelector("#result");
const watchlistElement = document.querySelector("#watchlist");
const statusElement = document.querySelector("#status");


// RENDER

function render() {
    renderCurrencySelect();
    renderResult();
    renderWatchlist();
    renderStatus();
}


function renderCurrencySelect() {
    currencySelect.innerHTML = "";

    if (state.loading) {
        currencySelect.innerHTML = `
          <option>Loading currencies...</option>
        `;
        currencySelect.disabled = true;
        return;
    }

    if (state.error) {
        currencySelect.innerHTML = `
          <option>Unable to load currencies</option>
        `;
        currencySelect.disabled = true;
        return;
    }

    currencySelect.disabled = false;

    state.currencies.forEach(currency => {
        const option = document.createElement("option");

        option.value = currency;
        option.textContent = currency;

        if (currency === state.selectedCurrency) {
            option.selected = true;
        }

        currencySelect.appendChild(option);
    });
}


function renderResult() {
    if (state.loading) {
        resultElement.innerHTML = `
          <span class="message">Loading exchange rates...</span>
        `;
        return;
    }

    if (state.error) {
        resultElement.innerHTML = `
          <div class="error">
            ${escapeHTML(state.error)}
          </div>
        `;
        return;
    }

    if (state.validationError) {
        resultElement.innerHTML = `
          <div class="error">
            ${escapeHTML(state.validationError)}
          </div>
        `;
        return;
    }

    if (state.result === null) {
        resultElement.innerHTML = `
          <span class="message">
            Enter an ETB amount and choose a currency.
          </span>
        `;
        return;
    }

    const formatted = new Intl.NumberFormat(undefined, {
        maximumFractionDigits: 4
    }).format(state.result.value);

    resultElement.innerHTML = `
        <strong>
          ${escapeHTML(state.result.amount.toString())} ETB =
          ${formatted} ${escapeHTML(state.result.currency)}
        </strong>
      `;
}


function renderWatchlist() {
    watchlistElement.innerHTML = "";

    if (state.watchlist.length === 0) {
        watchlistElement.innerHTML = `
          <li class="empty">
            Your watchlist is empty.
          </li>
        `;
        return;
    }

    state.watchlist.forEach(currency => {
        const li = document.createElement("li");

        li.innerHTML = `
          <span>${escapeHTML(currency)}</span>
          <button
            type="button"
            class="remove-btn"
            data-currency="${escapeHTML(currency)}"
          >
            Remove
          </button>
        `;

        watchlistElement.appendChild(li);
    });
}


function renderStatus() {
    if (state.loading) {
        statusElement.textContent = "";
        return;
    }

    if (state.error) {
        statusElement.textContent = "";
        return;
    }

    statusElement.innerHTML = `
        <span class="success">
          Rates updated successfully.
        </span>
      `;
}

// EVENTS

converterForm.addEventListener("submit", event => {
    event.preventDefault();

    const amount = Number(amountInput.value);

    state.amount = amountInput.value;
    state.validationError = "";
    state.result = null;

    if (
        amountInput.value.trim() === "" ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        state.validationError =
            "Please enter a valid amount greater than zero.";
        render();
        return;
    }

    const rate = state.rates[state.selectedCurrency];

    if (!rate) {
        state.validationError =
            "The selected currency rate is unavailable.";
        render();
        return;
    }

    state.result = {
        amount,
        currency: state.selectedCurrency,
        value: amount * rate
    };

    render();
});


currencySelect.addEventListener("change", event => {
    state.selectedCurrency = event.target.value;

    localStorage.setItem(
        "birrWatchCurrency",
        state.selectedCurrency
    );

    state.result = null;
    state.validationError = "";

    render();
});


watchlistElement.addEventListener("click", event => {
    if (!event.target.classList.contains("remove-btn")) {
        return;
    }

    const currency = event.target.dataset.currency;

    state.watchlist = state.watchlist.filter(
        item => item !== currency
    );

    saveWatchlist();
    render();
});

// WATCHLIST ACTION

function addToWatchlist(currency) {
    if (!state.watchlist.includes(currency)) {
        state.watchlist.push(currency);
        saveWatchlist();
        render();
    }
}


function saveWatchlist() {
    localStorage.setItem(
        "birrWatchlist",
        JSON.stringify(state.watchlist)
    );
}

//  fetch API

async function loadRates() {
    state.loading = true;
    state.error = null;
    render();

    try {
        const response = await fetch(
            "https://open.er-api.com/v6/latest/ETB"
        );

        if (!response.ok) {
            throw new Error("Unable to fetch exchange rates.");
        }

        const data = await response.json();

        if (
            data.result !== "success" ||
            !data.rates ||
            typeof data.rates !== "object"
        ) {
            throw new Error("The exchange-rate service returned invalid data.");
        }

        state.rates = data.rates;

        state.currencies = Object.keys(data.rates).sort();

        // Make sure the saved currency still exists.
        if (!state.rates[state.selectedCurrency]) {
            state.selectedCurrency = "USD";
        }

        // Remove currencies from the saved watchlist
        // if they are no longer available.
        state.watchlist = state.watchlist.filter(
            currency => Boolean(state.rates[currency])
        );

        saveWatchlist();

        localStorage.setItem(
            "birrWatchCurrency",
            state.selectedCurrency
        );

        state.loading = false;
        state.error = null;

        render();
    } catch (error) {
        state.loading = false;
        state.error =
            "We couldn't load the exchange rates. Please check your internet connection and try again.";

        render();
    }
}


// SECURITY HELPER

function escapeHTML(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

// START APP


loadRates();