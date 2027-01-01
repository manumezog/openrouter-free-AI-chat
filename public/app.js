// AI Chat Comparator
// Static client: OpenRouter calls, local history, single + compare modes.

const STORAGE = {
  apiKey: "openrouter_api_key",
  conversations: "conversations",
  current: "current_conversation_id",
  mode: "chat_mode",
  filter: "model_filter",
  single: "selected_model_single",
  modelA: "selected_model_a",
  modelB: "selected_model_b",
  theme: "theme",
};

const PROVIDER_NAMES = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  meta: "Meta",
  "meta-llama": "Meta",
  mistralai: "Mistral",
  deepseek: "DeepSeek",
  qwen: "Qwen",
  "x-ai": "xAI",
  "z-ai": "Z.ai",
  nvidia: "NVIDIA",
  amazon: "Amazon",
  cohere: "Cohere",
  perplexity: "Perplexity",
  moonshotai: "Moonshot",
  microsoft: "Microsoft",
  openrouter: "OpenRouter",
  minimax: "MiniMax",
  tencent: "Tencent",
  liquid: "Liquid",
  nousresearch: "Nous",
};

const PROVIDER_ORDER = [
  "OpenRouter",
  "OpenAI",
  "Anthropic",
  "Google",
  "Meta",
  "Mistral",
  "DeepSeek",
  "Qwen",
  "xAI",
  "NVIDIA",
  "Amazon",
  "Cohere",
  "Perplexity",
];

const APP_STATE = {
  apiKey: localStorage.getItem(STORAGE.apiKey) || "",
  conversations: readJson(STORAGE.conversations, []),
  currentConversationId: localStorage.getItem(STORAGE.current) || null,
  allModels: [],
  availableModels: [],
  chatMode: localStorage.getItem(STORAGE.mode) || "single",
  modelFilter: localStorage.getItem(STORAGE.filter) || "free",
  selectedModelSingle: localStorage.getItem(STORAGE.single) || "",
  selectedModelA: localStorage.getItem(STORAGE.modelA) || "",
  selectedModelB: localStorage.getItem(STORAGE.modelB) || "",
  isLoading: false,
  pendingAttachments: [],
  modelsStatus: "idle",
  comparePanel: "A",
  pickerQuery: { single: "", A: "", B: "" },
};

const elements = {
  apiKeyModal: document.getElementById("api-key-modal"),
  apiKeyForm: document.getElementById("api-key-form"),
  apiKeyInput: document.getElementById("api-key-input"),
  apiKeyError: document.getElementById("api-key-error"),
  apiKeyCloseBtn: document.getElementById("api-key-close-btn"),
  apiKeyCancelBtn: document.getElementById("api-key-cancel-btn"),
  toggleKeyVisibility: document.getElementById("toggle-key-visibility"),
  conversationsList: document.getElementById("conversations-list"),
  newConversationBtn: document.getElementById("new-conversation-btn"),
  chatModeToggle: document.getElementById("chat-mode-toggle"),
  modelFilterToggle: document.getElementById("model-filter-toggle"),
  singleModelSelector: document.getElementById("single-model-selector"),
  dualModelSelectors: document.getElementById("dual-model-selectors"),
  panelAModelName: document.getElementById("panel-a-model-name"),
  panelBModelName: document.getElementById("panel-b-model-name"),
  singleChatContainer: document.getElementById("single-chat-container"),
  comparisonContainer: document.getElementById("comparison-container"),
  comparePanels: document.querySelector(".compare-panels"),
  messagesContainerSingle: document.getElementById("messages-container-single"),
  messagesContainerA: document.getElementById("messages-container-a"),
  messagesContainerB: document.getElementById("messages-container-b"),
  messageInput: document.getElementById("message-input"),
  sendBtn: document.getElementById("send-btn"),
  composer: document.getElementById("composer"),
  attachBtn: document.getElementById("attach-btn"),
  attachmentInput: document.getElementById("attachment-input"),
  attachmentTray: document.getElementById("attachment-tray"),
  settingsBtn: document.getElementById("settings-btn"),
  settingsBtnSidebar: document.getElementById("settings-btn-sidebar"),
  themeToggle: document.getElementById("theme-toggle"),
  themeToggleSidebar: document.getElementById("theme-toggle-sidebar"),
  sidebar: document.getElementById("sidebar"),
  sidebarOverlay: document.getElementById("sidebar-overlay"),
  mobileMenuToggle: document.getElementById("mobile-menu-toggle"),
  sidebarCloseBtn: document.getElementById("sidebar-close-btn"),
  toastRegion: document.getElementById("toast-region"),
};

const PICKERS = {
  single: {
    root: document.querySelector('[data-picker="single"]'),
    trigger: document.getElementById("model-trigger-single"),
    panel: document.getElementById("model-panel-single"),
    search: document.getElementById("model-search-single"),
    list: document.getElementById("model-list-single"),
  },
  A: {
    root: document.querySelector('[data-picker="A"]'),
    trigger: document.getElementById("model-trigger-a"),
    panel: document.getElementById("model-panel-a"),
    search: document.getElementById("model-search-a"),
    list: document.getElementById("model-list-a"),
  },
  B: {
    root: document.querySelector('[data-picker="B"]'),
    trigger: document.getElementById("model-trigger-b"),
    panel: document.getElementById("model-panel-b"),
    search: document.getElementById("model-search-b"),
    list: document.getElementById("model-list-b"),
  },
};

function readJson(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch (error) {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(url) {
  try {
    const parsed = new URL(url, window.location.origin);
    if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      return parsed.href;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function isFreeModel(model) {
  const pricing = model && model.pricing;
  if (!pricing) return false;
  return parseFloat(pricing.prompt) === 0 && parseFloat(pricing.completion) === 0;
}

function providerKey(modelId) {
  const raw = String(modelId || "").split("/")[0] || "other";
  return raw.replace(/^~/, "");
}

function providerLabel(modelId) {
  const key = providerKey(modelId);
  if (PROVIDER_NAMES[key]) return PROVIDER_NAMES[key];
  return key
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatContext(length) {
  const n = Number(length);
  if (!n) return "";
  if (n >= 1000000) return `${(n / 1000000).toFixed(n % 1000000 === 0 ? 0 : 1)}M ctx`;
  if (n >= 1000) return `${Math.round(n / 1000)}K ctx`;
  return `${n} ctx`;
}

function formatCost(cost) {
  const n = Number(cost);
  if (!Number.isFinite(n) || n === 0) return "$0.00";
  if (n < 0.0001) return `$${n.toFixed(6)}`;
  if (n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

function modelById(id) {
  return (
    APP_STATE.availableModels.find((model) => model.id === id) ||
    APP_STATE.allModels.find((model) => model.id === id) ||
    null
  );
}

function selectedIdFor(picker) {
  if (picker === "single") return APP_STATE.selectedModelSingle;
  if (picker === "A") return APP_STATE.selectedModelA;
  return APP_STATE.selectedModelB;
}

function setSelectedId(picker, id) {
  if (picker === "single") {
    APP_STATE.selectedModelSingle = id;
    localStorage.setItem(STORAGE.single, id);
  } else if (picker === "A") {
    APP_STATE.selectedModelA = id;
    localStorage.setItem(STORAGE.modelA, id);
  } else {
    APP_STATE.selectedModelB = id;
    localStorage.setItem(STORAGE.modelB, id);
  }
}

const OpenRouterAPI = {
  baseURL: "https://openrouter.ai/api/v1",

  async fetchAllModels() {
    const headers = {};
    if (APP_STATE.apiKey) {
      headers.Authorization = `Bearer ${APP_STATE.apiKey}`;
    }
    const response = await fetch(`${this.baseURL}/models`, { headers });
    if (!response.ok) {
      throw new Error("Failed to fetch models");
    }
    const data = await response.json();
    return data.data || [];
  },

  filterModels(allModels, filter) {
    if (filter === "all") return allModels;
    return allModels.filter((model) => {
      const free = isFreeModel(model);
      return filter === "free" ? free : !free;
    });
  },

  async sendMessage(messages, model, onChunk = null) {
    const useStreaming = onChunk !== null;
    const response = await fetch(`${this.baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${APP_STATE.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://ai-chat.mezapps.com/",
        "X-Title": "AIchatApp",
      },
      body: JSON.stringify({
        model,
        messages,
        stream: useStreaming,
      }),
    });

    if (!response.ok) {
      let message = "Failed to send message";
      try {
        const errorData = await response.json();
        message = errorData.error?.message || message;
      } catch (error) {
        message = `Request failed (${response.status})`;
      }
      throw new Error(message);
    }

    if (!useStreaming) {
      const data = await response.json();
      return {
        content: data.choices[0].message.content,
        usage: data.usage || {},
        model: data.model || model,
      };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullContent = "";
    let usage = {};
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            fullContent += delta;
            onChunk(delta, fullContent);
          }
          if (parsed.usage) usage = parsed.usage;
        } catch (error) {
          // Incomplete SSE chunks are ignored until the next read.
        }
      }
    }

    return { content: fullContent, usage, model };
  },

  getModelPricing(modelId) {
    const model = modelById(modelId);
    if (model && model.pricing) {
      return {
        prompt: parseFloat(model.pricing.prompt) || 0,
        completion: parseFloat(model.pricing.completion) || 0,
      };
    }
    return { prompt: 0, completion: 0 };
  },
};

const ConversationManager = {
  createConversation() {
    const newConversation = {
      id: Date.now().toString(),
      title: APP_STATE.chatMode === "compare" ? "New comparison" : "New chat",
      messages: [],
      modelA: APP_STATE.selectedModelA,
      modelB: APP_STATE.selectedModelB,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    APP_STATE.conversations.unshift(newConversation);
    APP_STATE.currentConversationId = newConversation.id;
    localStorage.setItem(STORAGE.current, newConversation.id);
    this.saveConversations();
    return newConversation;
  },

  getCurrentConversation() {
    return APP_STATE.conversations.find(
      (conversation) => conversation.id === APP_STATE.currentConversationId
    );
  },

  addMessage(role, content, panel = null, model = null, metrics = null, conversationId = null, attachments = null) {
    const conversation = conversationId
      ? APP_STATE.conversations.find((item) => item.id === conversationId)
      : this.getCurrentConversation();
    if (!conversation) return;

    conversation.messages.push({
      role,
      content,
      panel,
      model,
      metrics,
      attachments: attachments || undefined,
      timestamp: new Date().toISOString(),
    });

    if (
      role === "user" &&
      conversation.messages.filter((message) => message.role === "user").length === 1
    ) {
      const titleSource = content || attachments?.[0]?.name || "Attachment";
      conversation.title =
        titleSource.substring(0, 42) + (titleSource.length > 42 ? "…" : "");
    }

    conversation.updatedAt = new Date().toISOString();
    this.saveConversations();
  },

  switchConversation(conversationId) {
    APP_STATE.currentConversationId = conversationId;
    localStorage.setItem(STORAGE.current, conversationId);
    UI.renderMessages();
    UI.renderConversations();
    closeMobileSidebar();
  },

  deleteConversation(conversationId) {
    const removed = APP_STATE.conversations.find(
      (conversation) => conversation.id === conversationId
    );
    const attachmentIds = (removed?.messages || []).flatMap((message) =>
      (message.attachments || []).map((file) => file.id).filter(Boolean)
    );
    if (attachmentIds.length) deleteAttachmentPayloads(attachmentIds);

    APP_STATE.conversations = APP_STATE.conversations.filter(
      (conversation) => conversation.id !== conversationId
    );
    if (APP_STATE.currentConversationId === conversationId) {
      APP_STATE.currentConversationId = APP_STATE.conversations[0]?.id || null;
      if (APP_STATE.currentConversationId) {
        localStorage.setItem(STORAGE.current, APP_STATE.currentConversationId);
      } else {
        localStorage.removeItem(STORAGE.current);
      }
    }
    this.saveConversations();
    UI.renderConversations();
    UI.renderMessages();
  },

  saveConversations() {
    try {
      localStorage.setItem(
        STORAGE.conversations,
        JSON.stringify(conversationsForStorage())
      );
    } catch (error) {
      UI.showError("This browser could not save the chat history.");
    }
  },
};

const UI = {
  showApiKeyModal(options = {}) {
    const editing = Boolean(APP_STATE.apiKey) && options.editing;
    elements.apiKeyModal.hidden = false;
    document.getElementById("api-key-title").textContent = editing
      ? "Update your API key"
      : "Connect your API key";
    elements.apiKeyCloseBtn.hidden = !editing;
    elements.apiKeyCancelBtn.hidden = !editing;
    elements.apiKeyInput.value = editing ? APP_STATE.apiKey : "";
    elements.apiKeyInput.type = "password";
    elements.toggleKeyVisibility.textContent = "Show";
    elements.toggleKeyVisibility.setAttribute("aria-pressed", "false");
    elements.apiKeyError.hidden = true;
    elements.apiKeyInput.focus();
  },

  hideApiKeyModal() {
    elements.apiKeyModal.hidden = true;
  },

  renderConversations() {
    const list = elements.conversationsList;
    list.innerHTML = "";

    if (APP_STATE.conversations.length === 0) {
      list.innerHTML = `
        <div class="empty-history">
          <strong>No chats yet</strong>
          Start a conversation and it will show up here.
        </div>
      `;
      return;
    }

    APP_STATE.conversations.forEach((conversation) => {
      const item = document.createElement("div");
      item.className = "conversation-item";
      if (conversation.id === APP_STATE.currentConversationId) {
        item.classList.add("active");
      }

      const date = new Date(conversation.updatedAt);
      const prompts = conversation.messages.filter((message) => message.role === "user").length;
      item.innerHTML = `
        <button type="button" class="conversation-open">
          <div class="conversation-title">${escapeHtml(conversation.title)}</div>
          <div class="conversation-meta">
            <span>${prompts} ${prompts === 1 ? "prompt" : "prompts"}</span>
            <span>${escapeHtml(date.toLocaleDateString())}</span>
          </div>
        </button>
        <button type="button" class="conversation-delete" aria-label="Delete conversation">×</button>
      `;

      item.querySelector(".conversation-open").addEventListener("click", () => {
        ConversationManager.switchConversation(conversation.id);
      });
      item.querySelector(".conversation-delete").addEventListener("click", (event) => {
        event.stopPropagation();
        ConversationManager.deleteConversation(conversation.id);
      });
      list.appendChild(item);
    });
  },

  renderMessages() {
    const conversation = ConversationManager.getCurrentConversation();
    if (!conversation || conversation.messages.length === 0) {
      this.showWelcomeScreens();
      return;
    }

    if (APP_STATE.chatMode === "single") {
      const container = elements.messagesContainerSingle;
      container.innerHTML = `<div class="thread"></div>`;
      const thread = container.firstElementChild;
      const messages = conversation.messages;
      for (let index = 0; index < messages.length; index += 1) {
        const message = messages[index];
        if (message.role === "user") {
          thread.appendChild(this.createMessageElement(message));
          const replies = [];
          let next = index + 1;
          while (next < messages.length && messages[next].role !== "user") {
            replies.push(messages[next]);
            next += 1;
          }
          const chosen =
            replies.find((reply) => reply.panel === "single") ||
            replies.find((reply) => reply.panel === "A");
          if (chosen) thread.appendChild(this.createMessageElement(chosen));
          index = next - 1;
        } else if (message.panel === "single" || message.panel === "A") {
          thread.appendChild(this.createMessageElement(message));
        }
      }
    } else {
      this.renderComparePanel(elements.messagesContainerA, conversation, "A");
      this.renderComparePanel(elements.messagesContainerB, conversation, "B");
    }

    this.enhanceRenderedMessages();
    this.scrollToBottom();
  },

  renderComparePanel(container, conversation, panel) {
    if (!container) return;
    container.innerHTML = `<div class="thread"></div>`;
    const thread = container.firstElementChild;
    conversation.messages.forEach((message) => {
      if (message.role === "user" || message.panel === panel) {
        thread.appendChild(this.createMessageElement(message));
      }
    });
  },

  showWelcomeScreens() {
    const single = welcomeMarkup(
      "Chat with one model",
      "Pick a model above, then ask a question. History stays in this browser."
    );
    const compareA = welcomeMarkup(
      "Compare two models",
      "Choose Model A and Model B, then send one prompt to both."
    );
    const compareB = welcomeMarkup(
      "Second response lands here",
      "Model B answers the same prompt so you can compare quality, speed, and cost."
    );

    if (APP_STATE.chatMode === "single") {
      elements.messagesContainerSingle.innerHTML = single;
    } else {
      elements.messagesContainerA.innerHTML = compareA;
      elements.messagesContainerB.innerHTML = compareB;
    }
    this.bindPromptChips();
  },

  bindPromptChips() {
    document.querySelectorAll(".prompt-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        elements.messageInput.value = chip.dataset.prompt || "";
        handleTextareaInput();
        elements.messageInput.focus();
      });
    });
  },

  createMessageElement(message) {
    const messageEl = document.createElement("article");
    const isError = message.role === "assistant" && String(message.content).startsWith("❌ Error:");
    messageEl.className = `message ${message.role}${isError ? " error" : ""}`;

    const who = message.role === "user" ? "You" : "Assistant";
    let body;
    if (message.role === "user") {
      body = `<div class="message-body">${escapeHtml(message.content)}${renderAttachments(message.attachments)}</div>`;
    } else if (isError) {
      body = `<div class="message-body">${escapeHtml(String(message.content).replace(/^❌ Error:\s*/, ""))}</div>`;
    } else {
      body = `<div class="message-body md">${this.formatMessageContent(message.content)}</div>`;
    }

    let metricsHtml = "";
    if (message.role === "assistant" && message.metrics) {
      const metrics = message.metrics;
      metricsHtml = `
        <div class="message-metrics">
          <span class="metric">${escapeHtml(metrics.timeElapsed)}s</span>
          <span class="metric">${escapeHtml(metrics.wordCount)} words</span>
          <span class="metric">${escapeHtml(metrics.tokenCount)} tokens</span>
          <span class="metric">${escapeHtml(formatCost(metrics.cost))}</span>
        </div>
      `;
    }

    const copy =
      message.role === "assistant" && !isError
        ? `<div class="message-actions"><button type="button" class="copy-btn" data-copy>Copy</button></div>`
        : "";

    messageEl.innerHTML = `
      <div class="message-meta"><span>${who}</span></div>
      ${body}
      ${metricsHtml}
      ${copy}
    `;
    messageEl.dataset.raw = message.content;
    return messageEl;
  },

  formatMessageContent(content) {
    const source = String(content ?? "");
    const fences = [];
    let text = source.replace(/```([^\n`]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const token = `@@FENCE${fences.length}@@`;
      fences.push({ lang: (lang || "").trim(), code });
      return token;
    });

    text = escapeHtml(text);

    const inlines = [];
    text = text.replace(/`([^`]+)`/g, (_, code) => {
      const token = `@@INLINE${inlines.length}@@`;
      inlines.push(code);
      return token;
    });

    text = text.replace(/(?:^|\n)((?:\|[^\n]+\|(?:\n|$))+)/g, (match, tableContent) => {
      const rows = tableContent.trim().split("\n").filter(Boolean);
      if (rows.length < 2) return match;
      const parsed = rows.map((row) =>
        row
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim())
      );
      const separator = parsed[1] && parsed[1].every((cell) => /^:?-{3,}:?$/.test(cell));
      if (!separator) return match;

      let html = "<table><thead><tr>";
      parsed[0].forEach((cell) => {
        html += `<th>${cell}</th>`;
      });
      html += "</tr></thead><tbody>";
      parsed.slice(2).forEach((cells) => {
        html += "<tr>";
        cells.forEach((cell) => {
          html += `<td>${cell}</td>`;
        });
        html += "</tr>";
      });
      html += "</tbody></table>";
      return `\n${html}\n`;
    });

    text = text.replace(/^###### (.+)$/gm, "<h4>$1</h4>");
    text = text.replace(/^##### (.+)$/gm, "<h4>$1</h4>");
    text = text.replace(/^#### (.+)$/gm, "<h4>$1</h4>");
    text = text.replace(/^### (.+)$/gm, "<h3>$1</h3>");
    text = text.replace(/^## (.+)$/gm, "<h2>$1</h2>");
    text = text.replace(/^# (.+)$/gm, "<h1>$1</h1>");
    text = text.replace(/^---+$/gm, "<hr>");
    text = text.replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>");
    text = text.replace(/(?:<blockquote>.*<\/blockquote>\n?)+/g, (block) => block);

    text = text.replace(/^[\*\-] (.+)$/gm, "<li data-list=\"ul\">$1</li>");
    text = text.replace(/((?:<li data-list="ul">.*<\/li>\n?)+)/g, "<ul>$1</ul>");
    text = text.replace(/^\d+\. (.+)$/gm, "<li data-list=\"ol\">$1</li>");
    text = text.replace(/((?:<li data-list="ol">.*<\/li>\n?)+)/g, "<ol>$1</ol>");

    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      const href = safeUrl(url.replace(/&amp;/g, "&"));
      if (!href) return label;
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${applyInlineMarkup(label)}</a>`;
    });

    const links = [];
    text = text.replace(/<a\s[^>]*>[\s\S]*?<\/a>/g, (link) => {
      const token = `@@LINK${links.length}@@`;
      links.push(link);
      return token;
    });

    text = applyInlineMarkup(text);

    links.forEach((link, index) => {
      text = text.replace(`@@LINK${index}@@`, () => link);
    });

    inlines.forEach((code, index) => {
      text = text.replace(`@@INLINE${index}@@`, () => `<code>${code}</code>`);
    });

    text = text
      .split(/\n{2,}/)
      .map((block) => {
        const trimmed = block.trim();
        if (!trimmed) return "";
        if (/^@@FENCE\d+@@$/.test(trimmed)) return trimmed;
        if (/^<(h[1-4]|ul|ol|table|blockquote|hr|pre|div)/.test(trimmed)) {
          return trimmed.replace(/\n/g, "");
        }
        return `<p>${trimmed.replace(/\n/g, "<br>")}</p>`;
      })
      .join("");

    fences.forEach((fence, index) => {
      const lang = fence.lang || "code";
      const html = `<div class="code-wrap"><div class="code-bar"><span>${escapeHtml(lang)}</span><button type="button" class="code-copy" data-copy-code>Copy</button></div><pre><code>${escapeHtml(fence.code.replace(/\n$/, ""))}</code></pre></div>`;
      text = text.replace(`@@FENCE${index}@@`, () => html);
      text = text.replace(`<p>@@FENCE${index}@@</p>`, () => html);
    });

    return text;
  },

  enhanceRenderedMessages() {
    document.querySelectorAll("[data-copy]").forEach((button) => {
      button.addEventListener("click", async () => {
        const raw = button.closest(".message")?.dataset.raw || "";
        await copyText(raw, button);
      });
    });
    document.querySelectorAll("[data-copy-code]").forEach((button) => {
      button.addEventListener("click", async () => {
        const code = button.closest(".code-wrap")?.querySelector("code")?.textContent || "";
        await copyText(code, button);
      });
    });
  },

  addStreamingMessage(id, panel) {
    const container = containerFor(panel);
    if (!container) return;
    if (!container.querySelector(".thread")) {
      container.innerHTML = `<div class="thread"></div>`;
    }
    const messageEl = document.createElement("article");
    messageEl.className = "message assistant streaming";
    messageEl.id = id;
    messageEl.innerHTML = `
      <div class="message-meta"><span>Assistant</span></div>
      <div class="message-body md"><span class="streaming-content"></span><span class="stream-caret" aria-hidden="true"></span></div>
    `;
    container.querySelector(".thread").appendChild(messageEl);
    this.scrollToBottom();
  },

  updateStreamingMessage(id, content) {
    const messageEl = document.getElementById(id);
    if (!messageEl) return;
    const contentEl = messageEl.querySelector(".streaming-content");
    if (contentEl) contentEl.innerHTML = this.formatMessageContent(content);
    this.scrollToBottom();
  },

  removeStreamingMessage(id) {
    document.getElementById(id)?.remove();
  },

  scrollToBottom() {
    const containers =
      APP_STATE.chatMode === "single"
        ? [elements.messagesContainerSingle]
        : [elements.messagesContainerA, elements.messagesContainerB];
    containers.forEach((container) => {
      if (container) container.scrollTop = container.scrollHeight;
    });
  },

  async loadModels() {
    const generation = (APP_STATE.modelLoadGeneration || 0) + 1;
    APP_STATE.modelLoadGeneration = generation;
    APP_STATE.modelsStatus = "loading";
    this.refreshPickers();
    try {
      const models = await OpenRouterAPI.fetchAllModels();
      if (generation !== APP_STATE.modelLoadGeneration) return;
      APP_STATE.allModels = models;
      APP_STATE.modelsStatus = "ready";
      this.applyModelFilter();
    } catch (error) {
      if (generation !== APP_STATE.modelLoadGeneration) return;
      console.error("Error loading models:", error);
      APP_STATE.modelsStatus = "error";
      this.refreshPickers();
      this.showError("Failed to load models. Check the connection and API key.");
    }
  },

  applyModelFilter() {
    const models = OpenRouterAPI.filterModels(APP_STATE.allModels, APP_STATE.modelFilter);
    APP_STATE.availableModels = models;

    const sorted = [...models].sort((a, b) =>
      (a.name || a.id).localeCompare(b.name || b.id)
    );
    APP_STATE.sortedModels = sorted;

    const ids = new Set(sorted.map((model) => model.id));
    if (!ids.has(APP_STATE.selectedModelSingle) && sorted[0]) {
      setSelectedId("single", preferredModel(sorted, "openrouter/free") || sorted[0].id);
    }
    if (!ids.has(APP_STATE.selectedModelA) && sorted[0]) {
      setSelectedId("A", preferredModel(sorted, "openrouter/free") || sorted[0].id);
    }
    if (!ids.has(APP_STATE.selectedModelB) && sorted[0]) {
      const preferredB =
        preferredModel(sorted, "google/gemma-4-26b-a4b-it:free") ||
        preferredModel(sorted, "google/gemma-4-31b-it:free");
      const fallbackId =
        (preferredB && preferredB !== APP_STATE.selectedModelA && preferredB) ||
        (sorted.find((model) => model.id !== APP_STATE.selectedModelA) || sorted[0]).id;
      setSelectedId("B", fallbackId);
    }

    this.refreshPickers();
    this.updatePanelLabels();
  },

  refreshPickers() {
    ["single", "A", "B"].forEach((picker) => this.renderPicker(picker));
  },

  renderPicker(picker) {
    const ui = PICKERS[picker];
    if (!ui) return;

    const selected = modelById(selectedIdFor(picker));
    const textEl = ui.trigger.querySelector(".model-trigger-text");
    const metaEl = ui.trigger.querySelector(".model-trigger-meta");

    if (APP_STATE.modelsStatus === "loading") {
      textEl.textContent = "Loading models…";
      metaEl.textContent = "";
    } else if (APP_STATE.modelsStatus === "error") {
      textEl.textContent = "Could not load models";
      metaEl.textContent = "Retry in Settings";
    } else if (!selected) {
      textEl.textContent = APP_STATE.availableModels.length
        ? "Select a model"
        : `No ${APP_STATE.modelFilter === "all" ? "" : APP_STATE.modelFilter + " "}models`;
      metaEl.textContent = "";
    } else {
      textEl.textContent = selected.name || selected.id;
      metaEl.textContent = providerLabel(selected.id);
    }

    this.renderPickerList(picker);
  },

  renderPickerList(picker) {
    const ui = PICKERS[picker];
    const query = (APP_STATE.pickerQuery[picker] || "").trim().toLowerCase();
    const selected = selectedIdFor(picker);
    const models = (APP_STATE.sortedModels || APP_STATE.availableModels).filter((model) => {
      if (!query) return true;
      const haystack = `${model.name || ""} ${model.id} ${providerLabel(model.id)}`.toLowerCase();
      return haystack.includes(query);
    });

    if (APP_STATE.modelsStatus === "loading") {
      ui.list.innerHTML = `<div class="model-empty">Loading the model catalog…</div>`;
      return;
    }
    if (!models.length) {
      ui.list.innerHTML = `<div class="model-empty">No models match this search and filter.</div>`;
      return;
    }

    const groups = new Map();
    models.forEach((model) => {
      const label = providerLabel(model.id);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(model);
    });

    const labels = [...groups.keys()].sort((a, b) => {
      const ai = PROVIDER_ORDER.indexOf(a);
      const bi = PROVIDER_ORDER.indexOf(b);
      if (ai !== -1 || bi !== -1) {
        return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
      }
      return a.localeCompare(b);
    });

    ui.list.innerHTML = labels
      .map((label) => {
        const items = groups
          .get(label)
          .map((model) => {
            const free = isFreeModel(model);
            return `
              <button
                type="button"
                class="model-option${model.id === selected ? " selected" : ""}"
                role="option"
                aria-selected="${model.id === selected}"
                data-model-id="${escapeHtml(model.id)}"
              >
                <span class="model-option-name">${escapeHtml(model.name || model.id)}</span>
                <span class="model-option-side">
                  <span class="badge ${free ? "badge-free" : "badge-paid"}">${free ? "Free" : "Paid"}</span>
                  <span>${escapeHtml(formatContext(model.context_length))}</span>
                </span>
                <span class="model-option-id">${escapeHtml(model.id)}</span>
              </button>
            `;
          })
          .join("");
        return `
          <div class="provider-group">
            <div class="provider-heading">
              <span>${escapeHtml(label)}</span>
              <span>${groups.get(label).length}</span>
            </div>
            ${items}
          </div>
        `;
      })
      .join("");

    ui.list.querySelectorAll(".model-option").forEach((option) => {
      option.addEventListener("click", () => {
        setSelectedId(picker, option.dataset.modelId);
        this.closePicker(picker);
        this.refreshPickers();
        this.updatePanelLabels();
        ui.trigger.focus();
      });
    });
  },

  openPicker(picker) {
    this.closeAllPickers();
    const ui = PICKERS[picker];
    ui.root.classList.add("open");
    ui.panel.hidden = false;
    ui.trigger.setAttribute("aria-expanded", "true");
    APP_STATE.pickerQuery[picker] = "";
    ui.search.value = "";
    this.renderPickerList(picker);
    ui.search.focus();
  },

  closePicker(picker) {
    const ui = PICKERS[picker];
    ui.root.classList.remove("open");
    ui.panel.hidden = true;
    ui.trigger.setAttribute("aria-expanded", "false");
  },

  closeAllPickers() {
    ["single", "A", "B"].forEach((picker) => this.closePicker(picker));
  },

  updateChatMode() {
    const isSingle = APP_STATE.chatMode === "single";
    elements.singleModelSelector.hidden = !isSingle;
    elements.dualModelSelectors.hidden = isSingle;
    elements.singleChatContainer.hidden = !isSingle;
    elements.comparisonContainer.hidden = isSingle;

    elements.chatModeToggle.querySelectorAll(".segment").forEach((button) => {
      const active = button.dataset.mode === APP_STATE.chatMode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-checked", String(active));
    });

    this.renderMessages();
  },

  updatePanelLabels() {
    const modelA = modelById(APP_STATE.selectedModelA);
    const modelB = modelById(APP_STATE.selectedModelB);
    elements.panelAModelName.textContent = modelA ? modelA.name || modelA.id : "Select a model";
    elements.panelBModelName.textContent = modelB ? modelB.name || modelB.id : "Select a model";
  },

  showError(message) {
    this.toast(message, "error");
  },

  showSuccess(message) {
    this.toast(message, "success");
  },

  toast(message, kind) {
    const toast = document.createElement("div");
    toast.className = `toast ${kind || ""}`;
    toast.textContent = message;
    elements.toastRegion.appendChild(toast);
    setTimeout(() => toast.remove(), 4200);
  },
};

function welcomeMarkup(title, lead) {
  return `
    <div class="welcome">
      <h2>${title}</h2>
      <p>${lead}</p>
      <div class="prompt-list">
        <button type="button" class="prompt-chip" data-prompt="Explain this concept in plain language, then give a short example.">
          <strong>Explain a concept</strong>
          <span>Plain language, then a short example</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="Compare the tradeoffs of two approaches and recommend one.">
          <strong>Compare tradeoffs</strong>
          <span>Useful for checking how a model reasons</span>
        </button>
        <button type="button" class="prompt-chip" data-prompt="Write a small JavaScript function with comments, then show sample output.">
          <strong>Write a code sample</strong>
          <span>Checks formatting, code blocks, and copy</span>
        </button>
      </div>
    </div>
  `;
}

const ATTACHMENT_LIMITS = {
  maxFiles: 5,
  maxFileBytes: 4 * 1024 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
};

const ATTACHMENT_DB = "openrouter-chat-attachments";
const ATTACHMENT_STORE = "files";
let attachmentQueue = Promise.resolve();
let attachmentHydration = Promise.resolve();

function applyInlineMarkup(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<strong>$1</strong>")
    .replace(/~~(.+?)~~/g, "<del>$1</del>")
    .replace(/(^|[^\*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>");
}

function conversationsForStorage() {
  return APP_STATE.conversations.map((conversation) => ({
    ...conversation,
    messages: conversation.messages.map((message) => {
      if (!message.attachments) return message;
      return {
        ...message,
        attachments: message.attachments.map((file) =>
          file.id && file.stored
            ? {
                id: file.id,
                name: file.name,
                kind: file.kind,
                size: file.size,
                type: file.type,
                stored: true,
              }
            : file
        ),
      };
    }),
  }));
}

function openAttachmentDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("This browser cannot store attachments."));
      return;
    }
    const request = indexedDB.open(ATTACHMENT_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(ATTACHMENT_STORE)) {
        request.result.createObjectStore(ATTACHMENT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open attachment storage."));
  });
}

async function putAttachmentPayload(id, payload) {
  const db = await openAttachmentDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, "readwrite");
    tx.objectStore(ATTACHMENT_STORE).put(payload, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not save that attachment."));
  });
  db.close();
}

async function getAttachmentPayload(id) {
  const db = await openAttachmentDb();
  const payload = await new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, "readonly");
    const request = tx.objectStore(ATTACHMENT_STORE).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error("Could not read that attachment."));
  });
  db.close();
  return payload;
}

function deleteAttachmentPayloads(ids) {
  openAttachmentDb()
    .then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(ATTACHMENT_STORE, "readwrite");
          ids.forEach((id) => tx.objectStore(ATTACHMENT_STORE).delete(id));
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        }).finally(() => db.close())
    )
    .catch(() => {});
}

async function listAttachmentIds() {
  const db = await openAttachmentDb();
  const ids = await new Promise((resolve, reject) => {
    const tx = db.transaction(ATTACHMENT_STORE, "readonly");
    const request = tx.objectStore(ATTACHMENT_STORE).getAllKeys();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error || new Error("Could not list attachments."));
  });
  db.close();
  return ids;
}

function referencedAttachmentIds() {
  const ids = new Set();
  APP_STATE.conversations.forEach((conversation) => {
    conversation.messages.forEach((message) => {
      (message.attachments || []).forEach((file) => {
        if (file.id) ids.add(file.id);
      });
    });
  });
  return ids;
}

async function pruneOrphanAttachments() {
  const keep = referencedAttachmentIds();
  const ids = await listAttachmentIds();
  const orphans = ids.filter((id) => !keep.has(id));
  if (orphans.length) deleteAttachmentPayloads(orphans);
}

async function hydrateAttachmentPayloads() {
  const pending = [];
  APP_STATE.conversations.forEach((conversation) => {
    conversation.messages.forEach((message) => {
      (message.attachments || []).forEach((file) => {
        if (!file.id || file.dataUrl || file.text) return;
        pending.push(
          getAttachmentPayload(file.id)
            .then((payload) => {
              if (!payload) return;
              if (payload.dataUrl) file.dataUrl = payload.dataUrl;
              if (payload.text) file.text = payload.text;
              file.stored = true;
            })
            .catch(() => {})
        );
      });
    });
  });
  await Promise.all(pending);
}

async function persistMessageAttachments(attachments) {
  for (const file of attachments || []) {
    if (!file.id || file.stored) continue;
    try {
      await putAttachmentPayload(file.id, {
        dataUrl: file.dataUrl,
        text: file.text,
      });
      file.stored = true;
    } catch (error) {
      file.stored = false;
      UI.showError("This attachment will be sent, but it may not stay after a reload.");
    }
  }
}

function attachmentPayloadMissing(conversation) {
  return (conversation?.messages || []).some((message) =>
    (message.attachments || []).some(
      (file) => file.id && file.stored && !file.dataUrl && file.text == null
    )
  );
}

async function ensureAttachmentsReady() {
  await attachmentHydration;
  const conversation = ConversationManager.getCurrentConversation();
  if (attachmentPayloadMissing(conversation)) {
    await hydrateAttachmentPayloads();
  }
}

async function waitForAttachmentReads() {
  let seen;
  do {
    seen = attachmentQueue;
    await seen;
  } while (seen !== attachmentQueue);
}

function replyIsStreaming() {
  return Boolean(
    document.getElementById("streaming-msg-single") ||
      document.getElementById("streaming-msg-a") ||
      document.getElementById("streaming-msg-b")
  );
}

function withMime(dataUrl, mime) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return dataUrl;
  return `data:${mime};base64,${dataUrl.slice(comma + 1)}`;
}

function attachmentKind(file) {
  if (file.type.startsWith("image/")) return "image";
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "pdf";
  if (
    file.type.startsWith("text/") ||
    /\.(txt|md|markdown|json|csv|js|ts|py|html|css|xml|yml|yaml|log)$/i.test(file.name)
  ) {
    return "text";
  }
  return "";
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsText(file);
  });
}

function renderAttachmentTray() {
  const tray = elements.attachmentTray;
  if (!tray) return;
  tray.hidden = APP_STATE.pendingAttachments.length === 0;
  tray.innerHTML = APP_STATE.pendingAttachments
    .map((file, index) => {
      const preview =
        file.kind === "image"
          ? `<img src="${escapeHtml(file.dataUrl)}" alt="">`
          : "";
      return `<div class="attachment-chip">${preview}<span>${escapeHtml(file.name)}</span><button type="button" data-remove-attachment="${index}" aria-label="Remove ${escapeHtml(file.name)}">×</button></div>`;
    })
    .join("");
  tray.querySelectorAll("[data-remove-attachment]").forEach((button) => {
    button.addEventListener("click", () => {
      APP_STATE.pendingAttachments.splice(Number(button.dataset.removeAttachment), 1);
      renderAttachmentTray();
    });
  });
}

function pendingAttachmentBytes() {
  return APP_STATE.pendingAttachments.reduce((sum, file) => sum + (file.size || 0), 0);
}

function addAttachments(fileList) {
  const files = [...fileList];
  if (!files.length) return attachmentQueue;
  attachmentQueue = attachmentQueue.then(() => readAttachments(files)).catch(() => {});
  return attachmentQueue;
}

async function readAttachments(files) {
  for (const file of files) {
    if (APP_STATE.pendingAttachments.length >= ATTACHMENT_LIMITS.maxFiles) {
      UI.showError("You can attach up to 5 files.");
      break;
    }
    const kind = attachmentKind(file);
    if (!kind) {
      UI.showError(`${file.name} is not a supported attachment.`);
      continue;
    }
    if (
      file.size > ATTACHMENT_LIMITS.maxFileBytes ||
      pendingAttachmentBytes() + file.size > ATTACHMENT_LIMITS.maxTotalBytes
    ) {
      UI.showError("Attachments must be under 4 MB each and 8 MB total.");
      continue;
    }

    try {
      const attachment = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        name: file.name,
        kind,
        size: file.size,
        type: kind === "pdf" ? "application/pdf" : file.type,
      };
      if (kind === "text") attachment.text = await readFileAsText(file);
      else {
        const dataUrl = await readFileAsDataUrl(file);
        attachment.dataUrl = kind === "pdf" ? withMime(dataUrl, "application/pdf") : dataUrl;
      }

      if (
        APP_STATE.pendingAttachments.length >= ATTACHMENT_LIMITS.maxFiles ||
        pendingAttachmentBytes() + file.size > ATTACHMENT_LIMITS.maxTotalBytes
      ) {
        UI.showError("Attachments must be under 4 MB each and 8 MB total.");
        continue;
      }

      APP_STATE.pendingAttachments.push(attachment);
    } catch (error) {
      UI.showError(error.message || "Could not read that file.");
    }
  }
  renderAttachmentTray();
}

function containerFor(panel) {
  if (panel === "single") return elements.messagesContainerSingle;
  if (panel === "A") return elements.messagesContainerA;
  return elements.messagesContainerB;
}

function preferredModel(models, id) {
  return models.some((model) => model.id === id) ? id : "";
}

async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const original = button.textContent;
    button.textContent = "Copied";
    setTimeout(() => {
      button.textContent = original;
    }, 1200);
  } catch (error) {
    UI.showError("Could not copy to the clipboard.");
  }
}

function calculateMetrics(response, modelId, promptText) {
  const content = response.content || "";
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const tokenCount = response.usage?.completion_tokens || Math.ceil(content.length / 4);
  const promptTokens = response.usage?.prompt_tokens || Math.ceil(promptText.length / 4);
  const pricing = OpenRouterAPI.getModelPricing(modelId);
  const cost = (promptTokens * pricing.prompt + tokenCount * pricing.completion).toFixed(6);
  return {
    timeElapsed: response.timeElapsed,
    wordCount,
    tokenCount,
    cost,
  };
}

function renderAttachments(attachments) {
  if (!attachments || !attachments.length) return "";
  const items = attachments
    .map((file) => {
      if (file.kind === "image" && file.dataUrl) {
        return `<img src="${escapeHtml(file.dataUrl)}" alt="${escapeHtml(file.name)}">`;
      }
      return `<span class="message-file">${escapeHtml(file.name)}</span>`;
    })
    .join("");
  return `<div class="message-attachments">${items}</div>`;
}

function apiContentForUserMessage(message) {
  const attachments = message.attachments || [];
  if (!attachments.length) return message.content || "";

  const parts = [];
  const textBits = [];
  if (message.content) textBits.push(message.content);

  attachments.forEach((file) => {
    if (file.kind === "text") {
      textBits.push(`Attached file: ${file.name}\n\n${file.text || ""}`);
    } else if (file.kind === "image" && file.dataUrl) {
      parts.push({ type: "image_url", image_url: { url: file.dataUrl } });
    } else if (file.kind === "pdf" && file.dataUrl) {
      parts.push({
        type: "file",
        file: { filename: file.name, file_data: file.dataUrl },
      });
    }
  });

  if (textBits.length) parts.unshift({ type: "text", text: textBits.join("\n\n") });
  return parts.length === 1 && parts[0].type === "text" ? parts[0].text : parts;
}

function buildApiMessages(conversation) {
  return conversation.messages
    .filter((message) => message.role === "user")
    .map((message) => ({
      role: "user",
      content: apiContentForUserMessage(message),
    }));
}

async function handleSendMessage(event) {
  if (event) event.preventDefault();
  await waitForAttachmentReads();
  await ensureAttachmentsReady();
  const messageText = elements.messageInput.value.trim();
  const attachments = APP_STATE.pendingAttachments.slice();
  if ((!messageText && !attachments.length) || APP_STATE.isLoading) return;

  if (!APP_STATE.apiKey) {
    UI.showApiKeyModal();
    return;
  }

  if (APP_STATE.chatMode === "single") {
    if (!APP_STATE.selectedModelSingle) {
      UI.showError("Please select a model");
      return;
    }
  } else if (!APP_STATE.selectedModelA || !APP_STATE.selectedModelB) {
    UI.showError("Please select both Model A and Model B");
    return;
  }

  if (!ConversationManager.getCurrentConversation()) {
    ConversationManager.createConversation();
    UI.renderConversations();
  }

  await persistMessageAttachments(attachments);
  ConversationManager.addMessage("user", messageText, null, null, null, null, attachments);
  APP_STATE.pendingAttachments = [];
  renderAttachmentTray();
  elements.messageInput.value = "";
  elements.messageInput.style.height = "auto";
  UI.renderConversations();
  UI.renderMessages();

  APP_STATE.isLoading = true;
  elements.sendBtn.disabled = true;

  const conversation = ConversationManager.getCurrentConversation();
  const conversationId = conversation.id;
  const currentMessages = buildApiMessages(conversation);
  const stillCurrent = () => APP_STATE.currentConversationId === conversationId;

  if (APP_STATE.chatMode === "single") {
    const streamingMsgId = "streaming-msg-single";
    UI.addStreamingMessage(streamingMsgId, "single");
    const startTime = performance.now();
    try {
      const response = await OpenRouterAPI.sendMessage(
        currentMessages,
        APP_STATE.selectedModelSingle,
        (_chunk, fullContent) => {
          if (stillCurrent()) UI.updateStreamingMessage(streamingMsgId, fullContent);
        }
      );
      response.timeElapsed = ((performance.now() - startTime) / 1000).toFixed(2);
      UI.removeStreamingMessage(streamingMsgId);
      ConversationManager.addMessage(
        "assistant",
        response.content,
        "single",
        APP_STATE.selectedModelSingle,
        calculateMetrics(response, APP_STATE.selectedModelSingle, messageText),
        conversationId
      );
    } catch (error) {
      UI.removeStreamingMessage(streamingMsgId);
      ConversationManager.addMessage(
        "assistant",
        `❌ Error: ${error.message || "Failed to get response"}`,
        "single",
        APP_STATE.selectedModelSingle,
        null,
        conversationId
      );
    }
  } else {
    UI.addStreamingMessage("streaming-msg-a", "A");
    UI.addStreamingMessage("streaming-msg-b", "B");
    const startTimeA = performance.now();
    const startTimeB = performance.now();

    const [responseA, responseB] = await Promise.allSettled([
      OpenRouterAPI.sendMessage(
        currentMessages,
        APP_STATE.selectedModelA,
        (_chunk, fullContent) => {
          if (stillCurrent()) UI.updateStreamingMessage("streaming-msg-a", fullContent);
        }
      ).then((result) => {
        result.timeElapsed = ((performance.now() - startTimeA) / 1000).toFixed(2);
        return result;
      }),
      OpenRouterAPI.sendMessage(
        currentMessages,
        APP_STATE.selectedModelB,
        (_chunk, fullContent) => {
          if (stillCurrent()) UI.updateStreamingMessage("streaming-msg-b", fullContent);
        }
      ).then((result) => {
        result.timeElapsed = ((performance.now() - startTimeB) / 1000).toFixed(2);
        return result;
      }),
    ]);

    UI.removeStreamingMessage("streaming-msg-a");
    UI.removeStreamingMessage("streaming-msg-b");

    if (responseA.status === "fulfilled") {
      ConversationManager.addMessage(
        "assistant",
        responseA.value.content,
        "A",
        APP_STATE.selectedModelA,
        calculateMetrics(responseA.value, APP_STATE.selectedModelA, messageText),
        conversationId
      );
    } else {
      ConversationManager.addMessage(
        "assistant",
        `❌ Error: ${responseA.reason?.message || "Failed to get response"}`,
        "A",
        APP_STATE.selectedModelA,
        null,
        conversationId
      );
    }

    if (responseB.status === "fulfilled") {
      ConversationManager.addMessage(
        "assistant",
        responseB.value.content,
        "B",
        APP_STATE.selectedModelB,
        calculateMetrics(responseB.value, APP_STATE.selectedModelB, messageText),
        conversationId
      );
    } else {
      ConversationManager.addMessage(
        "assistant",
        `❌ Error: ${responseB.reason?.message || "Failed to get response"}`,
        "B",
        APP_STATE.selectedModelB,
        null,
        conversationId
      );
    }
  }

  UI.renderMessages();
  UI.renderConversations();
  APP_STATE.isLoading = false;
  elements.sendBtn.disabled = false;
  elements.messageInput.focus();
}

function handleNewConversation() {
  ConversationManager.createConversation();
  UI.renderConversations();
  UI.renderMessages();
  closeMobileSidebar();
  elements.messageInput.focus();
}

function handleChatModeChange(mode) {
  APP_STATE.chatMode = mode;
  localStorage.setItem(STORAGE.mode, mode);
  UI.closeAllPickers();
  UI.updateChatMode();
}

function handleModelFilterChange(filter) {
  APP_STATE.modelFilter = filter;
  localStorage.setItem(STORAGE.filter, filter);
  elements.modelFilterToggle.querySelectorAll(".segment").forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-checked", String(active));
  });
  UI.applyModelFilter();
}

function handleSaveApiKey(event) {
  if (event) event.preventDefault();
  const apiKey = elements.apiKeyInput.value.trim();
  if (!apiKey) {
    elements.apiKeyError.hidden = false;
    elements.apiKeyError.textContent = "Enter an API key to continue.";
    return;
  }

  APP_STATE.apiKey = apiKey;
  localStorage.setItem(STORAGE.apiKey, apiKey);
  UI.hideApiKeyModal();
  UI.loadModels();
}

function handleSettings() {
  UI.showApiKeyModal({ editing: true });
}

function handleTextareaInput() {
  elements.messageInput.style.height = "auto";
  elements.messageInput.style.height = `${elements.messageInput.scrollHeight}px`;
}

function handleComposerKey(event) {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    handleSendMessage();
  }
}

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

function applyTheme(theme, persist) {
  document.documentElement.setAttribute("data-theme", theme);
  if (persist) localStorage.setItem(STORAGE.theme, theme);
  const label = theme === "light" ? "Switch to dark theme" : "Switch to light theme";
  elements.themeToggle.setAttribute("aria-label", label);
  elements.themeToggleSidebar.setAttribute("aria-label", label);
  elements.themeToggleSidebar.querySelector(".theme-label").textContent =
    theme === "light" ? "Light" : "Dark";
}

function toggleTheme() {
  applyTheme(currentTheme() === "light" ? "dark" : "light", true);
}

function openMobileSidebar() {
  elements.sidebar.classList.add("open");
  elements.sidebarOverlay.hidden = false;
}

function closeMobileSidebar() {
  elements.sidebar.classList.remove("open");
  elements.sidebarOverlay.hidden = true;
}

function setupPicker(picker) {
  const ui = PICKERS[picker];
  ui.trigger.addEventListener("click", () => {
    if (ui.panel.hidden) UI.openPicker(picker);
    else UI.closePicker(picker);
  });
  ui.search.addEventListener("input", () => {
    APP_STATE.pickerQuery[picker] = ui.search.value;
    UI.renderPickerList(picker);
  });
  ui.search.addEventListener("keydown", (event) => {
    const options = [...ui.list.querySelectorAll(".model-option")];
    const index = options.findIndex((option) => option.classList.contains("active"));
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = options[Math.min(options.length - 1, index + 1)] || options[0];
      options.forEach((option) => option.classList.remove("active"));
      next?.classList.add("active");
      next?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const prev = options[Math.max(0, index - 1)] || options[0];
      options.forEach((option) => option.classList.remove("active"));
      prev?.classList.add("active");
      prev?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      const chosen = options[index] || options[0];
      chosen?.click();
    } else if (event.key === "Escape") {
      UI.closePicker(picker);
      ui.trigger.focus();
    }
  });
}

elements.apiKeyForm.addEventListener("submit", handleSaveApiKey);
elements.apiKeyCloseBtn.addEventListener("click", () => UI.hideApiKeyModal());
elements.apiKeyCancelBtn.addEventListener("click", () => UI.hideApiKeyModal());
elements.toggleKeyVisibility.addEventListener("click", () => {
  const showing = elements.apiKeyInput.type === "text";
  elements.apiKeyInput.type = showing ? "password" : "text";
  elements.toggleKeyVisibility.textContent = showing ? "Show" : "Hide";
  elements.toggleKeyVisibility.setAttribute("aria-pressed", String(!showing));
});
elements.newConversationBtn.addEventListener("click", handleNewConversation);
elements.composer.addEventListener("submit", handleSendMessage);
elements.settingsBtn.addEventListener("click", handleSettings);
elements.settingsBtnSidebar.addEventListener("click", handleSettings);
elements.themeToggle.addEventListener("click", toggleTheme);
elements.themeToggleSidebar.addEventListener("click", toggleTheme);
elements.messageInput.addEventListener("input", handleTextareaInput);
elements.messageInput.addEventListener("keydown", handleComposerKey);
elements.attachBtn.addEventListener("click", () => elements.attachmentInput.click());
elements.attachmentInput.addEventListener("change", () => {
  addAttachments(elements.attachmentInput.files);
  elements.attachmentInput.value = "";
});
elements.messageInput.addEventListener("paste", (event) => {
  const files = [...(event.clipboardData?.files || [])];
  if (files.length) {
    event.preventDefault();
    addAttachments(files);
  }
});
function dragHasFiles(event) {
  return [...(event.dataTransfer?.types || [])].includes("Files");
}

["dragenter", "dragover"].forEach((type) => {
  elements.composer.addEventListener(type, (event) => {
    if (!dragHasFiles(event)) return;
    event.preventDefault();
    elements.composer.classList.add("dragover");
  });
});
elements.composer.addEventListener("dragleave", () => {
  elements.composer.classList.remove("dragover");
});
elements.composer.addEventListener("drop", (event) => {
  elements.composer.classList.remove("dragover");
  const files = [...(event.dataTransfer?.files || [])];
  if (!files.length) return;
  event.preventDefault();
  addAttachments(files);
});

elements.chatModeToggle.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => handleChatModeChange(button.dataset.mode));
});
elements.modelFilterToggle.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => handleModelFilterChange(button.dataset.filter));
});

document.querySelectorAll(".compare-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    APP_STATE.comparePanel = tab.dataset.panel;
    elements.comparePanels.dataset.mobilePanel = tab.dataset.panel;
    document.querySelectorAll(".compare-tab").forEach((other) => {
      const active = other === tab;
      other.classList.toggle("active", active);
      other.setAttribute("aria-selected", String(active));
    });
    requestAnimationFrame(() => UI.scrollToBottom());
  });
});

setupPicker("single");
setupPicker("A");
setupPicker("B");

document.addEventListener("click", (event) => {
  if (!event.target.closest(".model-picker")) UI.closeAllPickers();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    UI.closeAllPickers();
    if (!elements.apiKeyModal.hidden && APP_STATE.apiKey) UI.hideApiKeyModal();
    closeMobileSidebar();
  }
});

elements.mobileMenuToggle.addEventListener("click", openMobileSidebar);
elements.sidebarCloseBtn.addEventListener("click", closeMobileSidebar);
elements.sidebarOverlay.addEventListener("click", closeMobileSidebar);

async function init() {
  applyTheme(currentTheme(), false);
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", (event) => {
    if (!localStorage.getItem(STORAGE.theme)) {
      applyTheme(event.matches ? "light" : "dark", false);
    }
  });
  UI.updateChatMode();
  elements.modelFilterToggle.querySelectorAll(".segment").forEach((button) => {
    const active = button.dataset.filter === APP_STATE.modelFilter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-checked", String(active));
  });

  UI.renderConversations();
  if (APP_STATE.currentConversationId) UI.renderMessages();

  attachmentHydration = hydrateAttachmentPayloads()
    .catch(() => {})
    .then(() => pruneOrphanAttachments().catch(() => {}));

  if (!APP_STATE.apiKey) {
    UI.showApiKeyModal();
    // The catalog is public, so the picker can still be populated.
    UI.loadModels();
  } else {
    await UI.loadModels();
  }

  await attachmentHydration;
  if (!APP_STATE.isLoading && !replyIsStreaming() && APP_STATE.currentConversationId) {
    UI.renderMessages();
  }
}

init();
