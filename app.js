const STORAGE_KEY = 'habitTrackerData';

let state = {
  habits: []
};

let currentHistoryHabitId = null;

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getToday() {
  return formatDate(new Date());
}

function getWeekDates() {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);

  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    dates.push(formatDate(d));
  }
  return dates;
}

function isFutureDate(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return target > today;
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.habits = parsed.habits || [];
    }
  } catch (e) {
    console.error('Failed to load data:', e);
    state.habits = [];
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits: state.habits }));
  } catch (e) {
    console.error('Failed to save data:', e);
    showToast('保存失败，请检查浏览器存储设置');
  }
}

function addHabit(name) {
  const trimmed = name.trim();
  if (!trimmed) return false;

  const habit = {
    id: generateId(),
    name: trimmed,
    createdAt: new Date().toISOString(),
    completedDates: []
  };
  state.habits.push(habit);
  saveData();
  render();
  showToast(`已添加习惯：${trimmed}`);
  return true;
}

function deleteHabit(id) {
  const habit = state.habits.find(h => h.id === id);
  if (!habit) return;

  if (!confirm(`确定要删除习惯「${habit.name}」吗？所有打卡记录将一并删除。`)) {
    return;
  }

  state.habits = state.habits.filter(h => h.id !== id);
  saveData();
  render();
  showToast('已删除习惯');
}

function toggleHabitDate(habitId, dateStr) {
  if (isFutureDate(dateStr)) return;

  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;

  const idx = habit.completedDates.indexOf(dateStr);
  if (idx > -1) {
    habit.completedDates.splice(idx, 1);
  } else {
    habit.completedDates.push(dateStr);
  }
  saveData();
  render();
}

function isHabitCompletedOn(habit, dateStr) {
  return habit.completedDates.includes(dateStr);
}

function getTodayCompletedCount() {
  const today = getToday();
  return state.habits.filter(h => isHabitCompletedOn(h, today)).length;
}

function getCurrentStreak(habit) {
  if (habit.completedDates.length === 0) return 0;

  const sorted = [...habit.completedDates].sort().reverse();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  let checkDate = new Date(today);

  const todayStr = formatDate(checkDate);
  if (!sorted.includes(todayStr)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  while (true) {
    const dateStr = formatDate(checkDate);
    if (sorted.includes(dateStr)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

function getCurrentStreakAllHabits() {
  if (state.habits.length === 0) return 0;
  return Math.max(...state.habits.map(h => getCurrentStreak(h)));
}

function getWeekCompletionRate() {
  if (state.habits.length === 0) return 0;

  const weekDates = getWeekDates();
  const today = getToday();

  let completedCount = 0;
  let totalCount = 0;

  state.habits.forEach(habit => {
    const habitCreated = new Date(habit.createdAt);
    const habitCreatedStr = formatDate(habitCreated);

    weekDates.forEach(dateStr => {
      if (dateStr <= today) {
        const isCompleted = isHabitCompletedOn(habit, dateStr);
        if (dateStr >= habitCreatedStr || isCompleted) {
          totalCount++;
          if (isCompleted) {
            completedCount++;
          }
        }
      }
    });
  });

  if (totalCount === 0) return 0;
  return Math.round((completedCount / totalCount) * 100);
}

function renderTodayDate() {
  const el = document.getElementById('todayDate');
  const today = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  el.textContent = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日 · ${weekdays[today.getDay()]}`;
}

function renderStats() {
  document.getElementById('todayCount').textContent = `${getTodayCompletedCount()}/${state.habits.length}`;
  document.getElementById('streakDays').textContent = getCurrentStreakAllHabits();
  document.getElementById('weekRate').textContent = `${getWeekCompletionRate()}%`;
  document.getElementById('habitCount').textContent = `${state.habits.length} 个习惯`;
}

function renderHabits() {
  const listEl = document.getElementById('habitList');
  const emptyEl = document.getElementById('emptyState');

  if (state.habits.length === 0) {
    listEl.innerHTML = '';
    listEl.appendChild(emptyEl);
    emptyEl.style.display = '';
    return;
  }

  const today = getToday();
  const fragment = document.createDocumentFragment();

  state.habits.forEach(habit => {
    const card = document.createElement('div');
    card.className = 'habit-card';
    card.dataset.habitId = habit.id;

    const completedToday = isHabitCompletedOn(habit, today);
    const streak = getCurrentStreak(habit);

    card.innerHTML = `
      <button class="check-btn ${completedToday ? 'completed' : ''}" data-action="toggle" data-habit-id="${habit.id}" aria-label="${completedToday ? '取消打卡' : '打卡'}">
        ${completedToday ? '✓' : ''}
      </button>
      <div class="habit-info">
        <div class="habit-name">${escapeHtml(habit.name)}</div>
        <div class="habit-meta">
          ${streak > 0 ? `<span class="habit-streak">🔥 连续 ${streak} 天</span>` : '还未开始打卡'}
        </div>
      </div>
      <button class="icon-btn" data-action="history" data-habit-id="${habit.id}" aria-label="补签记录" title="补签/查看记录">
        📅
      </button>
      <button class="icon-btn danger" data-action="delete" data-habit-id="${habit.id}" aria-label="删除习惯" title="删除习惯">
        🗑️
      </button>
    `;

    fragment.appendChild(card);
  });

  listEl.innerHTML = '';
  listEl.appendChild(fragment);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function render() {
  renderTodayDate();
  renderStats();
  renderHabits();
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.hidden = false;
  setTimeout(() => {
    toast.hidden = true;
  }, 2000);
}

function openAddModal() {
  const modal = document.getElementById('addModal');
  const input = document.getElementById('habitInput');
  modal.hidden = false;
  setTimeout(() => input.focus(), 100);
}

function closeModal(modalId) {
  document.getElementById(modalId).hidden = true;
}

function handleHabitCardClick(e) {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;
  const habitId = target.dataset.habitId;

  if (action === 'toggle') {
    toggleHabitDate(habitId, getToday());
  } else if (action === 'delete') {
    deleteHabit(habitId);
  } else if (action === 'history') {
    openHistoryModal(habitId);
  }
}

function openHistoryModal(habitId) {
  currentHistoryHabitId = habitId;
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;

  document.getElementById('historyTitle').textContent = `「${escapeHtml(habit.name)}」打卡记录`;
  renderCalendar();
  document.getElementById('historyModal').hidden = false;
}

function renderCalendar() {
  const calendar = document.getElementById('calendar');
  const habit = state.habits.find(h => h.id === currentHistoryHabitId);
  if (!habit) return;

  const weekDates = getWeekDates();
  const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日'];
  const today = getToday();

  calendar.innerHTML = '';

  weekDates.forEach((dateStr, idx) => {
    const date = new Date(dateStr + 'T00:00:00');
    const isCompleted = isHabitCompletedOn(habit, dateStr);
    const isFuture = isFutureDate(dateStr);
    const isToday = dateStr === today;

    const day = document.createElement('div');
    day.className = 'calendar-day';
    if (isCompleted) day.classList.add('completed');
    if (isToday) day.classList.add('today');
    if (isFuture) day.classList.add('disabled');
    day.dataset.date = dateStr;

    day.innerHTML = `
      <span class="calendar-day-label">${weekdayLabels[idx]}</span>
      <span class="calendar-day-date">${date.getDate()}</span>
    `;

    if (!isFuture) {
      day.addEventListener('click', () => {
        toggleHabitDate(currentHistoryHabitId, dateStr);
        renderCalendar();
      });
    }

    calendar.appendChild(day);
  });
}

function initEventListeners() {
  document.getElementById('addBtn').addEventListener('click', openAddModal);

  document.getElementById('confirmAdd').addEventListener('click', () => {
    const input = document.getElementById('habitInput');
    const name = input.value;
    if (name.trim()) {
      if (addHabit(name)) {
        input.value = '';
        closeModal('addModal');
      }
    }
  });

  document.getElementById('habitInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      document.getElementById('confirmAdd').click();
    }
  });

  document.getElementById('habitList').addEventListener('click', handleHabitCardClick);

  document.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', e => {
      const modal = e.target.closest('.modal');
      if (modal) modal.hidden = true;
    });
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal:not([hidden])').forEach(m => {
        m.hidden = true;
      });
    }
  });
}

function init() {
  loadData();
  initEventListeners();
  render();
}

document.addEventListener('DOMContentLoaded', init);
