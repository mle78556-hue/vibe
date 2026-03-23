(() => {
  const STORAGE_KEY = "vibe_todos_v1";

  /** @type {{id:string, text:string, completed:boolean, createdAt:number, priority:'high'|'medium'|'low'}[]} */
  let todos = [];
  let editingId = null;

  const $ = (sel) => document.querySelector(sel);

  const els = {
    form: $("#todoForm"),
    input: $("#todoInput"),
    prioritySelect: $("#prioritySelect"),
    addBtn: $("#addBtn"),
    clearDoneBtn: $("#clearDoneBtn"),
    clearAllBtn: $("#clearAllBtn"),
    list: $("#todoList"),
    empty: $("#emptyState"),
    countTodo: $("#countTodo"),
    countDone: $("#countDone"),
  };

  function normalizePriority(p) {
    const v = String(p ?? "").trim();
    if (v === "high" || v === "高") return "high";
    if (v === "medium" || v === "中") return "medium";
    if (v === "low" || v === "低") return "low";
    return "medium";
  }

  function safeParseTodos(raw) {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((t) => t && typeof t === "object")
        .map((t) => ({
          id: String(t.id ?? ""),
          text: String(t.text ?? ""),
          completed: Boolean(t.completed),
          createdAt: Number(t.createdAt ?? Date.now()),
          priority: normalizePriority(t.priority ?? t.priorityLevel ?? t.pri),
        }))
        .filter((t) => t.id && t.text.trim().length > 0);
    } catch {
      return [];
    }
  }

  function saveTodos() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }

  function uid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  function render() {
    const todoCount = todos.filter((t) => !t.completed).length;
    const doneCount = todos.filter((t) => t.completed).length;
    els.countTodo.textContent = String(todoCount);
    els.countDone.textContent = String(doneCount);

    els.list.innerHTML = "";
    els.empty.style.display = todos.length ? "none" : "block";

    for (const t of todos) {
      const li = document.createElement("li");
      li.className = "item";
      li.dataset.id = t.id;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "checkbox";
      checkbox.checked = t.completed;
      checkbox.setAttribute("aria-label", "标记完成");

      const pri = document.createElement("div");
      const priLabel = t.priority === "high" ? "高" : t.priority === "low" ? "低" : "中";
      pri.className = "priorityPill priority-" + t.priority;
      pri.textContent = "优先级：" + priLabel;

      const isEditing = editingId === t.id;
      let textNode;
      if (isEditing) {
        const editInput = document.createElement("input");
        editInput.className = "editInput";
        editInput.type = "text";
        editInput.value = t.text;
        editInput.dataset.action = "save";
        editInput.dataset.editId = t.id;
        editInput.setAttribute("aria-label", "编辑任务内容");
        if (t.completed) editInput.classList.add("completed");

        const saveFromInput = () => {
          const next = editInput.value;
          saveEditTodo(t.id, next);
        };

        editInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            saveFromInput();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            editingId = null;
            render();
          }
        });

        editInput.addEventListener("blur", () => {
          // blur 后保存；用户如果不改，文本会保持一致
          saveFromInput();
        });

        textNode = editInput;
      } else {
        const textWrap = document.createElement("div");
        textWrap.className = "text" + (t.completed ? " completed" : "");
        textWrap.textContent = t.text;
        textNode = textWrap;
      }

      const del = document.createElement("button");
      del.className = "deleteBtn";
      del.type = "button";
      del.dataset.action = "delete";
      del.dataset.id = t.id;
      del.setAttribute("aria-label", "删除任务");
      del.textContent = "×";

      const edit = document.createElement("button");
      edit.className = "editBtn";
      edit.type = "button";
      edit.dataset.action = "edit";
      edit.dataset.id = t.id;
      edit.setAttribute("aria-label", "编辑任务");
      edit.textContent = "✏️";

      li.appendChild(checkbox);
      li.appendChild(pri);
      li.appendChild(textNode);
      li.appendChild(edit);
      li.appendChild(del);

      els.list.appendChild(li);

      // Ensure the input is focused after render
      if (isEditing) {
        requestAnimationFrame(() => {
          const input = li.querySelector('input[data-edit-id="' + t.id + '"]');
          input?.focus?.();
          input?.select?.();
        });
      }
    }
  }

  function saveEditTodo(id, nextText) {
    const trimmed = String(nextText ?? "").trim();
    const idx = todos.findIndex((t) => t.id === id);
    if (idx === -1) return;

    // 空内容不保存；取消编辑态
    if (!trimmed) {
      editingId = null;
      render();
      return;
    }

    if (todos[idx].text === trimmed) {
      editingId = null;
      render();
      return;
    }

    todos[idx].text = trimmed;
    saveTodos();
    editingId = null;
    render();
  }

  function addTodo(text, priority) {
    const trimmed = text.trim();
    if (!trimmed) return;

    todos.unshift({
      id: uid(),
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
      priority: normalizePriority(priority),
    });

    saveTodos();
    render();
    els.input.focus();
  }

  function toggleTodo(id) {
    const idx = todos.findIndex((t) => t.id === id);
    if (idx === -1) return;
    editingId = null;
    todos[idx].completed = !todos[idx].completed;
    saveTodos();
    render();
  }

  function deleteTodo(id) {
    editingId = null;
    const before = todos.length;
    todos = todos.filter((t) => t.id !== id);
    if (todos.length === before) return;
    saveTodos();
    render();
  }

  function clearCompleted() {
    editingId = null;
    const before = todos.length;
    todos = todos.filter((t) => !t.completed);
    if (todos.length === before) return;
    saveTodos();
    render();
    els.input.focus();
  }

  function clearAll() {
    editingId = null;
    const ok = window.confirm("确定要把所有任务都清空吗？");
    if (!ok) return;
    todos = [];
    saveTodos();
    render();
    els.input.focus();
  }

  function init() {
    todos = safeParseTodos(localStorage.getItem(STORAGE_KEY));
    render();

    els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const pri = els.prioritySelect ? els.prioritySelect.value : "medium";
      addTodo(els.input.value, pri);
      els.input.value = "";
      if (els.prioritySelect) els.prioritySelect.value = "medium";
    });

    els.clearDoneBtn?.addEventListener("click", () => {
      clearCompleted();
    });

    // Event delegation for list items
    els.list.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      const btnDelete = target.closest('button[data-action="delete"]');
      if (btnDelete && btnDelete instanceof HTMLButtonElement) {
        const id = btnDelete.dataset.id;
        if (id) deleteTodo(id);
        return;
      }

      const btnEdit = target.closest('button[data-action="edit"]');
      if (btnEdit && btnEdit instanceof HTMLButtonElement) {
        const id = btnEdit.dataset.id;
        if (id) {
          editingId = id;
          render();
        }
        return;
      }
    });

    els.list.addEventListener("change", (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (!(target instanceof HTMLInputElement)) return;
      if (target.type !== "checkbox") return;

      const li = target.closest(".item");
      if (!li) return;
      const id = li.dataset.id;
      if (id) toggleTodo(id);
    });

    els.clearAllBtn?.addEventListener("click", () => {
      clearAll();
    });
  }

  init();
})();

