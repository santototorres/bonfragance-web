(function() {
  // Styles for the chat widget
  const style = document.createElement('style');
  style.textContent = `
    #bf-chat-widget {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 9999;
      font-family: 'Inter', sans-serif;
    }
    .bf-chat-btn {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: #000;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
      transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    .bf-chat-btn:hover {
      transform: scale(1.1);
    }
    .bf-chat-window {
      position: absolute;
      bottom: 80px;
      right: 0;
      width: 350px;
      height: 550px;
      max-height: calc(100vh - 100px);
      background: #F9F9F9;
      border-radius: 12px;
      box-shadow: 0 15px 35px rgba(0,0,0,0.2);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      opacity: 0;
      pointer-events: none;
      transform: translateY(20px);
      transition: all 0.3s ease;
    }
    .bf-chat-window.open {
      opacity: 1;
      pointer-events: auto;
      transform: translateY(0);
    }
    @media (max-width: 480px) {
      .bf-chat-window {
        position: fixed;
        bottom: 0;
        right: 0;
        width: 100vw;
        height: 100vh;
        max-height: 100vh;
        border-radius: 0;
      }
      .bf-chat-btn {
        bottom: 16px;
        right: 16px;
      }
    }
    .bf-chat-header {
      background: #000;
      color: #fff;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .bf-chat-header-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .bf-chat-avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #fff;
      color: #000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
    .bf-chat-title {
      font-family: 'Syne', sans-serif;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      font-size: 14px;
      margin: 0;
    }
    .bf-chat-subtitle {
      font-size: 10px;
      opacity: 0.7;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin: 0;
    }
    .bf-chat-close {
      background: none;
      border: none;
      color: #fff;
      cursor: pointer;
      opacity: 0.7;
      transition: opacity 0.2s;
    }
    .bf-chat-close:hover { opacity: 1; }
    
    .bf-chat-body {
      flex: 1;
      padding: 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    
    .bf-chat-msg {
      max-width: 85%;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 13px;
      line-height: 1.5;
      animation: bf-fade-up 0.3s ease;
    }
    .bf-chat-msg.bot {
      background: #fff;
      color: #000;
      align-self: flex-start;
      border-bottom-left-radius: 4px;
      border: 1px solid #eee;
    }
    .bf-chat-msg.user {
      background: #000;
      color: #fff;
      align-self: flex-end;
      border-bottom-right-radius: 4px;
    }
    
    .bf-chat-footer {
      padding: 16px;
      background: #fff;
      border-top: 1px solid #eee;
    }
    .bf-chat-input-wrapper {
      display: flex;
      gap: 8px;
      align-items: center;
      background: #F9F9F9;
      border-radius: 24px;
      padding: 4px 4px 4px 16px;
      border: 1px solid #ddd;
    }
    .bf-chat-input {
      flex: 1;
      border: none;
      background: transparent;
      outline: none;
      font-size: 13px;
      font-family: inherit;
    }
    .bf-chat-send {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #000;
      color: #fff;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s;
    }
    .bf-chat-send:hover { background: #333; }
    .bf-chat-send:disabled { background: #ccc; cursor: not-allowed; }
    
    /* Auth Form */
    .bf-chat-auth {
      position: absolute;
      inset: 0;
      background: #F9F9F9;
      z-index: 10;
      display: flex;
      flex-direction: column;
      padding: 32px 24px;
    }
    .bf-chat-auth-title {
      font-family: 'Syne', sans-serif;
      font-size: 20px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      margin-bottom: 8px;
      text-align: center;
    }
    .bf-chat-auth-desc {
      font-size: 12px;
      text-align: center;
      opacity: 0.6;
      margin-bottom: 32px;
    }
    .bf-chat-form-group {
      margin-bottom: 16px;
    }
    .bf-chat-form-label {
      display: block;
      font-size: 10px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      opacity: 0.5;
      margin-bottom: 8px;
    }
    .bf-chat-form-input {
      width: 100%;
      border: none;
      border-bottom: 1px solid #ccc;
      background: transparent;
      padding: 8px 0;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
    }
    .bf-chat-form-input:focus {
      border-color: #000;
    }
    .bf-chat-auth-btn {
      margin-top: 24px;
      width: 100%;
      background: #000;
      color: #fff;
      border: none;
      padding: 16px;
      font-size: 11px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      cursor: pointer;
      transition: background 0.2s;
    }
    .bf-chat-auth-btn:hover { background: #222; }
    .bf-chat-auth-btn:disabled { background: #ccc; cursor: not-allowed; }
    
    @keyframes bf-fade-up {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    /* Typing Indicator */
    .bf-typing {
      display: flex;
      gap: 4px;
      padding: 16px;
      align-items: center;
    }
    .bf-typing-dot {
      width: 6px;
      height: 6px;
      background: #ccc;
      border-radius: 50%;
      animation: bf-typing-bounce 1.4s infinite ease-in-out both;
    }
    .bf-typing-dot:nth-child(1) { animation-delay: -0.32s; }
    .bf-typing-dot:nth-child(2) { animation-delay: -0.16s; }
    @keyframes bf-typing-bounce {
      0%, 80%, 100% { transform: scale(0); }
      40% { transform: scale(1); }
    }
  `;
  document.head.appendChild(style);

  // Widget Container
  const widget = document.createElement('div');
  widget.id = 'bf-chat-widget';
  
  widget.innerHTML = `
    <div class="bf-chat-window" id="bf-chat-window">
      <!-- Header -->
      <div class="bf-chat-header">
        <div class="bf-chat-header-info">
          <div class="bf-chat-avatar">✨</div>
          <div>
            <h4 class="bf-chat-title">Milu</h4>
            <p class="bf-chat-subtitle">Asistente Virtual</p>
          </div>
        </div>
        <button class="bf-chat-close" id="bf-chat-close">
          <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
      </div>
      
      <!-- Lead Auth Layer -->
      <div class="bf-chat-auth" id="bf-chat-auth" style="display: none;">
        <h3 class="bf-chat-auth-title">¡Hola! Soy Milu</h3>
        <p class="bf-chat-auth-desc">Para brindarte una mejor asesoría, por favor déjanos tus datos de contacto.</p>
        <div class="bf-chat-form-group">
          <label class="bf-chat-form-label">Nombre y Apellido</label>
          <input type="text" id="bf-chat-name" class="bf-chat-form-input" placeholder="Ej. Camila Giraldo" />
        </div>
        <div class="bf-chat-form-group">
          <label class="bf-chat-form-label">WhatsApp</label>
          <input type="tel" id="bf-chat-phone" class="bf-chat-form-input" placeholder="Ej. 3001234567" />
        </div>
        <button class="bf-chat-auth-btn" id="bf-chat-auth-btn">Comenzar Chat</button>
      </div>
      
      <!-- Chat Interface -->
      <div class="bf-chat-body" id="bf-chat-body">
        <div class="bf-chat-msg bot">
          ¡Hola! Soy Milu ✨. Estoy aquí para ayudarte a descubrir tu aroma ideal o resolver cualquier duda sobre nuestros perfumes y envíos. ¿En qué puedo asesorarte hoy?
        </div>
      </div>
      <div class="bf-chat-footer">
        <div class="bf-chat-input-wrapper">
          <input type="text" id="bf-chat-input" class="bf-chat-input" placeholder="Escribe un mensaje..." autocomplete="off">
          <button id="bf-chat-send" class="bf-chat-send">
            <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        </div>
      </div>
    </div>
    
    <!-- Bubble Toggle -->
    <div class="bf-chat-btn" id="bf-chat-btn" title="Chatear con Milu">
      <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
    </div>
  `;
  document.body.appendChild(widget);

  // Logic
  const win = document.getElementById('bf-chat-window');
  const btnOpen = document.getElementById('bf-chat-btn');
  const btnClose = document.getElementById('bf-chat-close');
  const authLayer = document.getElementById('bf-chat-auth');
  const btnAuth = document.getElementById('bf-chat-auth-btn');
  const chatBody = document.getElementById('bf-chat-body');
  const inputMsg = document.getElementById('bf-chat-input');
  const btnSend = document.getElementById('bf-chat-send');

  let history = [];
  const IS_AUTHED_KEY = 'bf_milu_authed';

  btnOpen.addEventListener('click', () => {
    win.classList.add('open');
    if (!localStorage.getItem(IS_AUTHED_KEY)) {
      authLayer.style.display = 'flex';
    } else {
      setTimeout(() => inputMsg.focus(), 300);
    }
  });

  btnClose.addEventListener('click', () => {
    win.classList.remove('open');
  });

  // Auth Submit
  btnAuth.addEventListener('click', async () => {
    const name = document.getElementById('bf-chat-name').value.trim();
    const phone = document.getElementById('bf-chat-phone').value.trim();
    if (!name || !phone) return alert('Por favor ingresa todos tus datos.');

    btnAuth.disabled = true;
    btnAuth.innerText = 'CARGANDO...';

    try {
      await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: name, telefono: phone, origen: 'Chat Milu', respuestas: {}, perfil: 'Lead desde Chat' })
      });
      localStorage.setItem('bf_milu_name', name);
      localStorage.setItem(IS_AUTHED_KEY, 'true');
      authLayer.style.display = 'none';
      setTimeout(() => inputMsg.focus(), 100);
    } catch(e) {
      console.error(e);
      alert('Hubo un error iniciando el chat.');
      btnAuth.disabled = false;
      btnAuth.innerText = 'Comenzar Chat';
    }
  });

  function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
      tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[tag] || tag)
    );
  }

  function appendMessage(text, role) {
    const div = document.createElement('div');
    div.className = 'bf-chat-msg ' + role;
    
    // Escape HTML first to prevent XSS, then replace URLs with clickable <a> tags
    let safeText = escapeHTML(text);
    // Exclude trailing punctuation often found in markdown or sentences
    const urlRegex = /(https?:\/\/[^\s<)\]]+)/g;
    safeText = safeText.replace(urlRegex, function(url) {
      // Remove trailing dot or comma if present via string manipulation
      let cleanUrl = url;
      if (cleanUrl.endsWith('.') || cleanUrl.endsWith(',')) {
        cleanUrl = cleanUrl.slice(0, -1);
      }
      return '<a href="' + cleanUrl + '" target="_blank" style="color: #007bff; text-decoration: underline; font-weight: bold;">' + cleanUrl + '</a>';
    });
    
    // Replace newlines with <br> for formatting
    safeText = safeText.replace(/\n/g, '<br>');

    div.innerHTML = safeText;
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function appendTyping() {
    const div = document.createElement('div');
    div.id = 'bf-chat-typing';
    div.className = 'bf-chat-msg bot bf-typing';
    div.innerHTML = '<div class="bf-typing-dot"></div><div class="bf-typing-dot"></div><div class="bf-typing-dot"></div>';
    chatBody.appendChild(div);
    chatBody.scrollTop = chatBody.scrollHeight;
  }

  function removeTyping() {
    const div = document.getElementById('bf-chat-typing');
    if (div) div.remove();
  }

  async function sendMessage() {
    const text = inputMsg.value.trim();
    if (!text) return;
    
    inputMsg.value = '';
    btnSend.disabled = true;

    appendMessage(text, 'user');
    appendTyping();

    const customerName = localStorage.getItem('bf_milu_name') || 'Invitado';

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history, customerName })
      });
      const data = await res.json();
      removeTyping();
      
      if (data.reply) {
        appendMessage(data.reply, 'bot');
        history.push({ role: 'user', content: text });
        history.push({ role: 'assistant', content: data.reply });
      }
    } catch(e) {
      removeTyping();
      appendMessage('Tuve un pequeño problema técnico 😔, intenta escribir de nuevo.', 'bot');
    } finally {
      btnSend.disabled = false;
      inputMsg.focus();
    }
  }

  btnSend.addEventListener('click', sendMessage);
  inputMsg.addEventListener('keydown', e => {
    if (e.key === 'Enter') sendMessage();
  });

})();
