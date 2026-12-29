// CALCULATOR PROGRAM

const display = document.getElementById('display');
const historyLine = document.getElementById('history');
const keys = document.getElementById('keys');

const OPERATORS = ['+', '-', '*', '/'];
const SYMBOLS = { '+': ' + ', '-': ' − ', '*': ' × ', '/': ' ÷ ' };
const MAX_DIGITS = 15; // beyond this, JavaScript numbers lose accuracy

// The calculation as a list, e.g. ['12', '+', '3.5', '%']
let tokens = [];
// True right after "=" (or an error): the next digit starts a new calculation
let finished = false;

const lastToken = () => tokens[tokens.length - 1];
const isOperator = (token) => OPERATORS.includes(token);
const isNumber = (token) => token !== undefined && token !== '%' && !isOperator(token);

// ---------- INPUT ----------

function appendToDisplay(input) {
    if (isOperator(input)) {
        appendOperator(input);
    } else if (input === '%') {
        if (isNumber(lastToken())) tokens.push('%');
    } else {
        appendDigit(input);
    }
    finished = false;
    historyLine.textContent = '';
    render();
}

function appendDigit(input) {
    if (finished) tokens = [];

    const current = lastToken();
    if (current === '%') return;

    if (!isNumber(current)) {
        tokens.push(input === '.' ? '0.' : input);
        return;
    }
    if (input === '.' && current.includes('.')) return;
    if (input !== '.' && current.replace('.', '').length >= MAX_DIGITS) return;

    // Replace a lone 0 so "0" then "5" gives "5", not "05"
    tokens[tokens.length - 1] = current === '0' && input !== '.' ? input : current + input;
}

function appendOperator(operator) {
    const current = lastToken();

    if (current === undefined) {
        // Only a minus sign can start a calculation; otherwise start from 0
        if (operator !== '-') tokens.push('0');
    } else if (isOperator(current)) {
        // Allow a negative number after × or ÷, e.g. 5 × −2
        const startsNegative = operator === '-' && (current === '*' || current === '/');
        if (!startsNegative) {
            if (tokens.length === 1) return; // just a leading minus sign
            while (isOperator(lastToken())) tokens.pop();
        }
    }
    tokens.push(operator);
}

function clearDisplay() {
    tokens = [];
    finished = false;
    historyLine.textContent = '';
    render();
}

function backspace() {
    if (finished) {
        clearDisplay();
        return;
    }
    const current = lastToken();
    // Numbers like 1e+21 can't be edited digit by digit, so remove them whole
    if (isNumber(current) && current.length > 1 && !current.includes('e')) {
        tokens[tokens.length - 1] = current.slice(0, -1);
    } else {
        tokens.pop();
    }
    render();
}

// ---------- CALCULATION ----------

function calculate() {
    if (finished || tokens.length === 0 || isOperator(lastToken())) return;

    const expression = formatTokens(tokens);
    finished = true;
    try {
        const result = evaluate(tokens);
        // Rounding hides floating point noise, so 0.1 + 0.2 gives 0.3
        tokens = [String(Number(result.toPrecision(12)))];
        historyLine.textContent = expression + ' =';
        render();
    } catch (error) {
        tokens = [];
        historyLine.textContent = expression;
        showText(error.message);
    }
}

// Works out the answer with × and ÷ done before + and −
function evaluate(list) {
    let position = 0;

    // A number with an optional minus sign before it and % after it
    function readNumber() {
        let sign = 1;
        if (list[position] === '-') {
            sign = -1;
            position++;
        }
        let value = sign * Number(list[position++]);
        const percent = list[position] === '%';
        if (percent) {
            value /= 100;
            position++;
        }
        return { value, percent };
    }

    // A run of numbers joined by × and ÷
    function readTerm() {
        let { value, percent } = readNumber();
        while (list[position] === '*' || list[position] === '/') {
            const operator = list[position++];
            const next = readNumber().value;
            if (operator === '/' && next === 0) throw new Error("Can't divide by 0");
            value = operator === '*' ? value * next : value / next;
            percent = false;
        }
        return { value, percent };
    }

    let total = readTerm().value;
    while (position < list.length) {
        const operator = list[position++];
        const term = readTerm();
        // 200 + 10% means 200 plus 10% of 200
        const amount = term.percent ? total * term.value : term.value;
        total = operator === '+' ? total + amount : total - amount;
    }

    if (!Number.isFinite(total)) throw new Error('Number too large');
    return total;
}

// ---------- DISPLAY ----------

// Adds thousands separators: 1234567.5 -> 1,234,567.5
function formatNumber(text) {
    if (text.includes('e')) return text.replace('-', '−');
    const [whole, decimals] = text.split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ',').replace('-', '−');
    return decimals === undefined ? grouped : grouped + '.' + decimals;
}

function formatTokens(list) {
    return list.map((token, i) => {
        if (token === '%') return '%';
        if (!isOperator(token)) return formatNumber(token);
        const isMinusSign = token === '-' && (i === 0 || isOperator(list[i - 1]));
        return isMinusSign ? '−' : SYMBOLS[token];
    }).join('');
}

function render() {
    showText(formatTokens(tokens) || '0');
}

function showText(text) {
    display.textContent = text;
    display.classList.toggle('medium', text.length > 10 && text.length <= 16);
    display.classList.toggle('small', text.length > 16);
    // Keep the newest input in view
    display.scrollLeft = display.scrollWidth;
    historyLine.scrollLeft = historyLine.scrollWidth;
}

// ---------- EVENTS ----------

const actions = { clear: clearDisplay, backspace, calculate };

keys.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.action) {
        actions[button.dataset.action]();
    } else {
        appendToDisplay(button.dataset.value);
    }
});

document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (/^[0-9.+\-*/%]$/.test(event.key)) {
        appendToDisplay(event.key);
    } else if (event.key === ',') {
        appendToDisplay('.');
    } else if (event.key === 'Enter' || event.key === '=') {
        calculate();
    } else if (event.key === 'Backspace') {
        backspace();
    } else if (event.key === 'Escape' || event.key === 'Delete') {
        clearDisplay();
    } else {
        return;
    }
    // Stops Enter re-pressing the last clicked button, and / opening Firefox search
    event.preventDefault();
});
