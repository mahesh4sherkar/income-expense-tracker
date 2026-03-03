// ===== State =====
const entries = [];

// ===== Chart instance =====
let chartInstance = null;

// ===== DOM References =====
const form = document.getElementById('entryForm');
const labelInput = document.getElementById('label');
const typeSelect = document.getElementById('type');
const amountInput = document.getElementById('amount');
const formError = document.getElementById('formError');
const entriesBody = document.getElementById('entriesBody');
const emptyRow = document.getElementById('emptyRow');
const chartEmpty = document.getElementById('chartEmpty');

const totalIncomeEl = document.getElementById('totalIncome');
const totalExpenseEl = document.getElementById('totalExpense');
const netBalanceEl = document.getElementById('netBalance');
const balanceCard = document.querySelector('.balance-card');

// ===== Form Submit =====
form.addEventListener('submit', (e) => {
  e.preventDefault();
  formError.textContent = '';

  const label = labelInput.value.trim();
  const type = typeSelect.value;
  const amount = parseFloat(amountInput.value);

  if (!label) {
    formError.textContent = 'Please enter a label for this entry.';
    labelInput.focus();
    return;
  }

  if (isNaN(amount) || amount <= 0) {
    formError.textContent = 'Please enter a valid amount greater than $0.';
    amountInput.focus();
    return;
  }

  entries.push({ label, type, amount });

  // Reset form
  labelInput.value = '';
  amountInput.value = '';
  labelInput.focus();

  render();
});

// ===== Delete Entry =====
function deleteEntry(index) {
  entries.splice(index, 1);
  render();
}

// ===== Format Currency =====
function formatCurrency(value) {
  return '$' + value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ===== Render All =====
function render() {
  renderTable();
  renderSummary();
  renderChart();
}

// ===== Render Table =====
function renderTable() {
  // Clear existing rows (keep emptyRow in DOM, will toggle)
  const rows = entriesBody.querySelectorAll('tr:not(#emptyRow)');
  rows.forEach(row => row.remove());

  if (entries.length === 0) {
    emptyRow.style.display = '';
    return;
  }

  emptyRow.style.display = 'none';

  entries.forEach((entry, i) => {
    const tr = document.createElement('tr');

    const badgeClass = entry.type === 'Income' ? 'badge-income' : 'badge-expense';
    const amountClass = entry.type === 'Income' ? 'amount-income' : 'amount-expense';
    const sign = entry.type === 'Income' ? '+' : '-';

    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${escapeHtml(entry.label)}</td>
      <td><span class="type-badge ${badgeClass}">${entry.type}</span></td>
      <td class="${amountClass}">${sign}${formatCurrency(entry.amount)}</td>
      <td><button class="btn btn-delete" onclick="deleteEntry(${i})">Delete</button></td>
    `;

    entriesBody.appendChild(tr);
  });
}

// ===== Render Summary =====
function renderSummary() {
  const totalIncome = entries
    .filter(e => e.type === 'Income')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpense = entries
    .filter(e => e.type === 'Expense')
    .reduce((sum, e) => sum + e.amount, 0);

  const net = totalIncome - totalExpense;

  totalIncomeEl.textContent = formatCurrency(totalIncome);
  totalExpenseEl.textContent = formatCurrency(totalExpense);
  netBalanceEl.textContent = (net >= 0 ? '+' : '-') + formatCurrency(Math.abs(net));

  // Update balance card style based on positive/negative
  if (net < 0) {
    balanceCard.classList.add('negative');
  } else {
    balanceCard.classList.remove('negative');
  }
}

// ===== Render Chart =====
function renderChart() {
  const ctx = document.getElementById('pieChart').getContext('2d');
  const pieCanvas = document.getElementById('pieChart');

  const totalIncome = entries
    .filter(e => e.type === 'Income')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpense = entries
    .filter(e => e.type === 'Expense')
    .reduce((sum, e) => sum + e.amount, 0);

  if (entries.length === 0) {
    chartEmpty.style.display = 'block';
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
    pieCanvas.style.display = 'none';
    return;
  }

  chartEmpty.style.display = 'none';
  pieCanvas.style.display = 'block';

  const labels = ['Income', 'Expenses'];
  const data = [totalIncome, totalExpense];
  const backgroundColors = [
    'rgba(72, 187, 120, 0.85)',
    'rgba(252, 129, 129, 0.85)'
  ];
  const borderColors = ['#276749', '#9b2c2c'];

  if (chartInstance) {
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data = data;
    chartInstance.update();
    return;
  }

  chartInstance = new Chart(ctx, {
    type: 'pie',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: {
            color: '#4a5568',
            font: { size: 14, weight: '600' },
            padding: 20,
          }
        },
        tooltip: {
          callbacks: {
            label: (tooltipItem) => {
              const type = tooltipItem.label;
              const value = tooltipItem.parsed;
              const sign = type === 'Income' ? '+' : '-';
              return ` ${type}: ${sign}${formatCurrency(value)}`;
            }
          }
        }
      }
    }
  });
}

// ===== Escape HTML =====
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
