// ============================================================
// INTERFAZ PRINCIPAL - CLUB RUNNING CARORA (CONECTADA A FIREBASE)
// ============================================================

(function () {
  const MONTHS_LIST = ClubDB.MONTHS_LIST;
  const DAYS_LIST = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const LEVELS_LIST = ["Todos", "Principiante", "Intermedio", "Avanzado"];
  const MEMBER_LEVELS = ["Principiante", "Intermedio", "Avanzado"];

  const state = {
    view: "inicio", // inicio | entrenamientos | portal | admin
    portalAuthTab: "login", // login | register
    workoutFilter: "Todos",
    adminTab: "pagos", // pagos | corredores | entrenamientos | config
    paymentFilter: "POR VERIFICAR", // POR VERIFICAR | APROBADO | RECHAZADO | TODOS
    memberSearch: "",
    memberFilter: "TODOS",
    editingWorkoutId: null,
    pendingReceipt: { dataUrl: "", name: "" },
  };

  const root = document.getElementById("app-root");
  const navLinks = document.getElementById("nav-links");
  const modalOverlay = document.getElementById("modal-overlay");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");

  // ---------- UTILIDADES ----------
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3600);
  }

  function openModal(title, htmlContent) {
    modalTitle.textContent = title;
    modalBody.innerHTML = htmlContent;
    modalOverlay.classList.remove("hidden");
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
    modalBody.innerHTML = "";
  }

  function solvencyBadge(status) {
    if (status === "SOLVENTE" || status === "APROBADO") {
      return `<span class="badge badge-green">● ${esc(status)}</span>`;
    }
    if (status === "POR VERIFICAR") {
      return `<span class="badge badge-amber">● POR VERIFICAR</span>`;
    }
    return `<span class="badge badge-red">● ${esc(status || "PENDIENTE")}</span>`;
  }

  function levelBadge(level) {
    if (level === "Principiante") return `<span class="badge badge-green">${esc(level)}</span>`;
    if (level === "Intermedio") return `<span class="badge badge-amber">${esc(level)}</span>`;
    if (level === "Avanzado") return `<span class="badge badge-red">${esc(level)}</span>`;
    return `<span class="badge badge-blue">${esc(level)}</span>`;
  }

  function workoutCardClass(level) {
    if (level === "Principiante") return "workout-card level-3k";
    if (level === "Intermedio") return "workout-card level-5k";
    if (level === "Avanzado") return "workout-card level-10k";
    return "workout-card";
  }

  function getInitials(name) {
    const parts = String(name || "C").trim().split(/\s+/);
    return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }

  function navigate(view, opts = {}) {
    state.view = view;
    if (opts.portalAuthTab) state.portalAuthTab = opts.portalAuthTab;
    if (opts.adminTab) state.adminTab = opts.adminTab;
    navLinks.classList.remove("open");
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === view);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`${label} copiado`, "success"),
        () => showToast("Copia manualmente: " + text, "info")
      );
    } else {
      showToast("Copia manualmente: " + text, "info");
    }
  }

  function renderWorkoutCard(w, showAdminButtons = false) {
    return `
      <article class="${workoutCardClass(w.level)}">
        <div class="workout-top">
          <span class="day-pill">${esc(w.day)} · ${esc(w.time)}</span>
          ${levelBadge(w.level)}
        </div>
        <h3 class="workout-title">${esc(w.title)}</h3>
        <div class="workout-desc">${esc(w.description || "Sin detalles adicionales.")}</div>
        <div class="workout-meta">
          <span>📍 ${esc(w.location)}</span>
          <span>🏃 ${esc(w.coachName || "Entrenador")}</span>
        </div>
        ${
          showAdminButtons
            ? `<div style="display:flex;gap:8px;margin-top:6px;">
                <button class="btn btn-outline btn-sm" data-edit-workout="${esc(w.id)}" type="button">Editar</button>
                <button class="btn btn-red btn-sm" data-delete-workout="${esc(w.id)}" type="button">Eliminar</button>
              </div>`
            : ""
        }
      </article>
    `;
  }

  // ---------- VISTA 1: INICIO ----------
  function renderInicio() {
    const members = ClubDB.getMembers();
    const workouts = ClubDB.getWorkouts();
    const cfg = window.CLUB_CONFIG;
    const isAdmin = ClubDB.isAdmin();

    return `
      <section class="hero">
        <div class="container hero-grid">
          <div>
            <div class="hero-badge">📍 ${esc(cfg.location)}</div>
            <h1>Club Running <span>Carora</span></h1>
            <p class="hero-lead">
              Más que un grupo de entrenamiento, somos una comunidad comprometida con la disciplina, la salud y el compañerismo. Únete, lleva el control de tus aportes y revisa la planificación semanal de cada salida.
            </p>
            <div class="hero-actions">
              <button class="btn btn-gold" data-go-register type="button">Únete al Club</button>
              <button class="btn btn-red" data-nav="portal" type="button">Reportar Pago Mensual $${cfg.monthlyFeeUsd}</button>
              <button class="btn btn-ghost" data-nav="entrenamientos" type="button">Ver Entrenamientos</button>
            </div>
            <div class="hero-stats">
              <div class="hero-stat">
                <strong>${isAdmin ? members.length : "Todos"}</strong>
                <span>${isAdmin ? "Corredores registrados" : "Los niveles bienvenidos"}</span>
              </div>
              <div class="hero-stat">
                <strong>${workouts.length}</strong>
                <span>Sesiones esta semana</span>
              </div>
              <div class="hero-stat">
                <strong>$${cfg.monthlyFeeUsd}</strong>
                <span>Aporte mensual USD</span>
              </div>
            </div>
          </div>

          <div class="hero-card">
            <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <circle cx="60" cy="60" r="54" fill="#13235B" stroke="#F59E0B" stroke-width="5"/>
              <circle cx="60" cy="60" r="44" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" stroke-dasharray="4 4"/>
              <path d="M32 76L49 44L62 62L76 38L90 76" stroke="#FBBF24" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="76" cy="28" r="6" fill="#DC2626"/>
              <text x="60" y="96" text-anchor="middle" fill="#FFFFFF" font-family="Outfit, Arial, sans-serif" font-size="11" font-weight="800" letter-spacing="2">CARORA</text>
            </svg>
            <h3>Gestión Transparente</h3>
            <p>Aporte mensual accesible de $${cfg.monthlyFeeUsd} USD. Cada corredor ve su historial, antigüedad y estado de solvencia en un solo lugar.</p>
            <span class="hero-card-pill">✓ Punto base: ${esc(cfg.meetingPoint)}</span>
          </div>
        </div>
      </section>

      <section class="page-section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Entrenamientos de esta semana</h2>
              <p class="section-subtitle">Actualizados directamente por los entrenadores desde el panel del club.</p>
            </div>
            <button class="btn btn-outline btn-sm" data-nav="entrenamientos" type="button">Ver todos →</button>
          </div>
          ${
            workouts.length
              ? `<div class="grid-3">${workouts.slice(0, 3).map((w) => renderWorkoutCard(w)).join("")}</div>`
              : `<div class="empty-state">Aún no hay entrenamientos publicados para esta semana.</div>`
          }

          <div class="mission-grid">
            <div class="mission-card">
              <div class="mission-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              </div>
              <h3>Comunidad abierta</h3>
              <p class="section-subtitle">Desde nivel Principiante hasta Avanzado. Todos entrenamos con respeto y apoyo mutuo.</p>
            </div>
            <div class="mission-card">
              <div class="mission-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
              <h3>Pagos con comprobante</h3>
              <p class="section-subtitle">Sube tu captura de Pago Móvil desde el teléfono y el comité la verifica directo en tu perfil.</p>
            </div>
            <div class="mission-card">
              <div class="mission-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <h3>Antigüedad y asistencia</h3>
              <p class="section-subtitle">Llevamos el registro de cuánto tiempo tienes en el club y tus asistencias a los entrenamientos.</p>
            </div>
          </div>

          <div class="cta-strip">
            <div>
              <h3>¿Listo para sumar kilómetros con nosotros?</h3>
              <p>Crea tu cuenta de corredor en menos de un minuto o entra al panel administrativo si formas parte del comité.</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:10px;">
              <button class="btn btn-gold" data-go-register type="button">Registrarme Ahora</button>
              <button class="btn btn-ghost" data-nav="admin" type="button">Acceso Comité Admin</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // ---------- VISTA 2: ENTRENAMIENTOS ----------
  function renderEntrenamientos() {
    const all = ClubDB.getWorkouts();
    const filtered =
      state.workoutFilter === "Todos"
        ? all
        : all.filter((w) => w.level === state.workoutFilter || w.level === "Todos");
    const weekLabel = all[0]?.weekLabel || "Planificación semanal";

    return `
      <section class="page-section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Planificación de Entrenamientos</h2>
              <p class="section-subtitle">${esc(weekLabel)} · Punto de encuentro habitual: ${esc(window.CLUB_CONFIG.meetingPoint)}</p>
            </div>
            <button class="btn btn-navy btn-sm" data-go-admin-workouts type="button">Subir / Editar entrenamientos (Admin)</button>
          </div>

          <div class="pills-row">
            ${LEVELS_LIST.map(
              (lv) => `
              <button class="pill ${state.workoutFilter === lv ? "active" : ""}" data-workout-filter="${esc(lv)}" type="button">${esc(lv)}</button>
            `
            ).join("")}
          </div>

          ${
            filtered.length
              ? `<div class="grid-3">${filtered.map((w) => renderWorkoutCard(w)).join("")}</div>`
              : `<div class="empty-state">No hay entrenamientos publicados para "${esc(state.workoutFilter)}".</div>`
          }
        </div>
      </section>
    `;
  }

  // ---------- VISTA 3: PORTAL CORREDOR ----------
  function renderPortal() {
    if (!ClubDB.isReady()) {
      return `<section class="page-section"><div class="container"><div class="empty-state">Conectando con la base de datos...</div></div></section>`;
    }

    const user = ClubDB.getCurrentUser();
    const member = ClubDB.getCurrentMember();

    if (!user) {
      return `
        <section class="page-section">
          <div class="container auth-box">
            <div class="section-header" style="justify-content:center;text-align:center;">
              <div>
                <h2 class="section-title">Portal de Corredores</h2>
                <p class="section-subtitle">Ingresa a tu cuenta o regístrate para reportar tu mensualidad y ver tu historial.</p>
              </div>
            </div>

            <div class="card">
              <div class="tabs-bar">
                <button class="tab-btn ${state.portalAuthTab === "login" ? "active" : ""}" data-portal-tab="login" type="button">Iniciar Sesión</button>
                <button class="tab-btn ${state.portalAuthTab === "register" ? "active" : ""}" data-portal-tab="register" type="button">Registrarme</button>
              </div>

              ${
                state.portalAuthTab === "login"
                  ? `
                  <form id="form-member-login" class="stack">
                    <div class="form-group">
                      <label for="login-id">Correo electrónico</label>
                      <input id="login-id" class="form-control" type="email" placeholder="tu-correo@ejemplo.com" required />
                    </div>
                    <div class="form-group">
                      <label for="login-pass">Clave</label>
                      <input id="login-pass" class="form-control" type="password" placeholder="••••••" required />
                    </div>
                    <button class="btn btn-navy btn-block" type="submit">Entrar a mi Portal</button>
                  </form>
                  <div class="hint-box" style="margin-top:16px;">
                    ¿Primera vez aquí? Crea tu cuenta en la pestaña <strong>Registrarme</strong> con tu correo y una clave de mínimo 6 caracteres.
                  </div>
                `
                  : `
                  <form id="form-member-register">
                    <div class="form-grid">
                      <div class="form-group full">
                        <label for="reg-name">Nombre y Apellido *</label>
                        <input id="reg-name" class="form-control" type="text" placeholder="Ej: Juan Pérez" required />
                      </div>
                      <div class="form-group">
                        <label for="reg-cedula">Cédula *</label>
                        <input id="reg-cedula" class="form-control" type="text" placeholder="V-25.000.000" required />
                      </div>
                      <div class="form-group">
                        <label for="reg-phone">WhatsApp *</label>
                        <input id="reg-phone" class="form-control" type="tel" placeholder="0414-0000000" required />
                      </div>
                      <div class="form-group">
                        <label for="reg-email">Correo electrónico *</label>
                        <input id="reg-email" class="form-control" type="email" placeholder="correo@ejemplo.com" required />
                      </div>
                      <div class="form-group">
                        <label for="reg-password">Clave *</label>
                        <input id="reg-password" class="form-control" type="password" minlength="6" placeholder="Mínimo 6 caracteres" required />
                      </div>
                      <div class="form-group full">
                        <label for="reg-level">Nivel / Grupo</label>
                        <select id="reg-level" class="form-control">
                          ${MEMBER_LEVELS.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join("")}
                        </select>
                      </div>
                    </div>
                    <button class="btn btn-gold btn-block" style="margin-top:16px;" type="submit">Crear mi cuenta en el Club</button>
                  </form>
                `
              }
            </div>
          </div>
        </section>
      `;
    }

    if (!member) {
      const errMsg = ClubDB.getLastError();
      return `
        <section class="page-section">
          <div class="container auth-box">
            <div class="empty-state">
              <p style="margin-bottom:10px;"><strong>Cargando tu perfil de corredor...</strong></p>
              ${errMsg ? `<p style="color:var(--red-600);margin-bottom:12px;">${esc(errMsg)}</p>` : ""}
              <button id="btn-member-logout" class="btn btn-outline btn-sm" type="button">Cerrar sesión</button>
            </div>
          </div>
        </section>
      `;
    }

    const myPayments = ClubDB.getPayments(user.uid);
    const pm = window.CLUB_CONFIG.pagoMovil;
    const todayIso = new Date().toISOString().split("T")[0];

    return `
      <section class="page-section">
        <div class="container">
          <div class="profile-banner">
            <div class="profile-identity">
              <div class="avatar-circle">${esc(getInitials(member.fullName))}</div>
              <div>
                <h2 style="font-size:1.45rem;">${esc(member.fullName)}</h2>
                <div style="color:#cbd5e1;font-size:0.9rem;margin-top:2px;">
                  ${esc(member.email)} · ${esc(member.cedula)} ${member.phone ? `· ${esc(member.phone)}` : ""}
                </div>
                <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                  ${levelBadge(member.level)}
                  ${solvencyBadge(member.solvencyStatus)}
                </div>
              </div>
            </div>
            <button id="btn-member-logout" class="btn btn-ghost btn-sm" type="button">Cerrar sesión</button>
          </div>

          <div class="profile-stats">
            <div class="kpi-card">
              <div class="kpi-label">Tiempo en el club</div>
              <div class="kpi-value" style="font-size:1.5rem;">${member.joinedAt ? esc(ClubDB.formatTenure(member.joinedAt)) : "Por asignar"}</div>
              <div style="font-size:0.8rem;color:var(--text-soft);">${member.joinedAt ? `Ingreso: ${esc(ClubDB.formatDateEs(member.joinedAt))}` : "El comité actualizará tu fecha de ingreso"}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Asistencias registradas</div>
              <div class="kpi-value" style="font-size:1.5rem;">${member.attendanceCount || 0}</div>
              <div style="font-size:0.8rem;color:var(--text-soft);">Última: ${member.lastAttendanceAt ? esc(ClubDB.formatDateEs(member.lastAttendanceAt)) : "Aún sin marcar"}</div>
            </div>
            <div class="kpi-card ${member.solvencyStatus === "SOLVENTE" ? "green" : member.solvencyStatus === "POR VERIFICAR" ? "amber" : "red"}">
              <div class="kpi-label">Solvente hasta</div>
              <div class="kpi-value" style="font-size:1.35rem;">${esc(member.lastPaidMonth || "Ninguno")}</div>
              <div style="font-size:0.8rem;color:var(--text-soft);">Aporte mensual: $${window.CLUB_CONFIG.monthlyFeeUsd} USD</div>
            </div>
          </div>

          <div class="grid-2" style="align-items:start;">
            <!-- Formulario de Reporte de Pago -->
            <div class="card">
              <h3 style="font-size:1.25rem;margin-bottom:6px;">Reportar Pago Mensual ($${window.CLUB_CONFIG.monthlyFeeUsd} USD)</h3>
              <p class="section-subtitle" style="margin-bottom:14px;">Realiza tu pago y adjunta la captura para que el comité lo verifique.</p>

              <div class="pm-box">
                <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;color:var(--navy-700);margin-bottom:6px;">
                  Datos Pago Móvil del Club
                </div>
                <div class="pm-row">
                  <span>Banco</span>
                  <strong>${esc(pm.banco)}</strong>
                </div>
                <div class="pm-row">
                  <span>Teléfono</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <strong>${esc(pm.telefono)}</strong>
                    <button class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:0.74rem;" data-copy="${esc(pm.telefono)}" data-copy-label="Teléfono" type="button">Copiar</button>
                  </div>
                </div>
                <div class="pm-row">
                  <span>Cédula / RIF</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <strong>${esc(pm.cedulaRif)}</strong>
                    <button class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:0.74rem;" data-copy="${esc(pm.cedulaRif)}" data-copy-label="Cédula/RIF" type="button">Copiar</button>
                  </div>
                </div>
                <div class="pm-row">
                  <span>Titular</span>
                  <strong>${esc(pm.titular)}</strong>
                </div>
              </div>

              <form id="form-payment-report" class="stack">
                <div class="form-grid">
                  <div class="form-group">
                    <label for="pay-month">Desde qué mes</label>
                    <select id="pay-month" class="form-control">
                      ${MONTHS_LIST.map((m) => `<option value="${esc(m)}" ${m === "Diciembre 2026" ? "selected" : ""}>${esc(m)}</option>`).join("")}
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="pay-count">Cantidad de meses a pagar</label>
                    <select id="pay-count" class="form-control">
                      ${Array.from({ length: 12 }, (_, i) => i + 1)
                        .map((n) => `<option value="${n}">${n} ${n === 1 ? "mes" : "meses"} ($${n * window.CLUB_CONFIG.monthlyFeeUsd} USD)</option>`)
                        .join("")}
                    </select>
                  </div>
                  <div class="form-group full">
                    <div id="pay-coverage-summary" class="hint-box">
                      <strong>Total a pagar: $${window.CLUB_CONFIG.monthlyFeeUsd} USD</strong> · Cubre: Diciembre 2026
                    </div>
                  </div>
                  <div class="form-group full">
                    <label for="pay-method">Método de pago</label>
                    <select id="pay-method" class="form-control">
                      <option>Pago Móvil (Bs)</option>
                      <option>Transferencia Bancaria (Bs)</option>
                      <option>Efectivo USD</option>
                      <option>Zelle / Binance</option>
                    </select>
                  </div>
                  <div class="form-group">
                    <label for="pay-ref">Nro. de Referencia *</label>
                    <input id="pay-ref" class="form-control" type="text" placeholder="Ej: 12345678" required />
                  </div>
                  <div class="form-group">
                    <label for="pay-date">Fecha del pago *</label>
                    <input id="pay-date" class="form-control" type="date" value="${todayIso}" required />
                  </div>
                </div>

                <div class="receipt-preview-box">
                  <label for="pay-file" style="cursor:pointer;display:block;font-weight:700;color:var(--navy-900);margin-bottom:4px;">
                    📷 Adjuntar captura del pago (opcional)
                  </label>
                  <p style="font-size:0.8rem;color:var(--text-soft);margin-bottom:8px;">JPG, PNG o WEBP — se optimiza automáticamente para guardarse rápido.</p>
                  <input id="pay-file" type="file" accept="image/*" style="max-width:100%;" />
                  ${
                    state.pendingReceipt.dataUrl
                      ? `<div style="margin-top:10px;">
                          <img src="${state.pendingReceipt.dataUrl}" alt="Vista previa del comprobante" />
                          <div style="font-size:0.78rem;color:var(--text-soft);margin-top:4px;">${esc(state.pendingReceipt.name)}</div>
                        </div>`
                      : ""
                  }
                </div>

                <button class="btn btn-red btn-block" type="submit">Enviar Reporte de Pago</button>
              </form>
            </div>

            <!-- Historial de Pagos del Corredor -->
            <div class="card">
              <h3 style="font-size:1.25rem;margin-bottom:6px;">Mi Historial de Pagos</h3>
              <p class="section-subtitle" style="margin-bottom:14px;">Aquí ves todos los pagos que has reportado y si ya fueron aprobados.</p>
              ${
                myPayments.length
                  ? `<div class="stack">
                      ${myPayments
                        .map(
                          (p) => `
                        <div style="border:1px solid var(--border);border-radius:12px;padding:14px;display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;">
                          <div>
                            <div style="font-weight:700;color:var(--navy-900);">${esc(p.month)} · $${p.amountUsd} USD</div>
                            <div style="font-size:0.84rem;color:var(--text-muted);">${esc(p.method)} · Ref: <strong>#${esc(p.reference)}</strong></div>
                            <div style="font-size:0.8rem;color:var(--text-soft);">Fecha de pago: ${esc(ClubDB.formatDateEs(p.paymentDate))}</div>
                            ${p.adminNote ? `<div style="font-size:0.82rem;color:var(--navy-700);margin-top:6px;"><strong>Nota del comité:</strong> ${esc(p.adminNote)}</div>` : ""}
                          </div>
                          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;">
                            ${solvencyBadge(p.status)}
                            ${
                              p.receiptDataUrl
                                ? `<button class="btn btn-outline btn-sm" data-view-receipt="${esc(p.id)}" type="button">Ver captura</button>`
                                : `<span style="font-size:0.76rem;color:var(--text-soft);">Sin captura</span>`
                            }
                          </div>
                        </div>
                      `
                        )
                        .join("")}
                    </div>`
                  : `<div class="empty-state">Todavía no has reportado ningún pago.</div>`
              }
            </div>
          </div>
        </div>
      </section>
    `;
  }

  // ---------- VISTA 4: PANEL ADMIN ----------
  function renderAdmin() {
    if (!ClubDB.isReady()) {
      return `<section class="page-section"><div class="container"><div class="empty-state">Conectando con la base de datos...</div></div></section>`;
    }

    const admin = ClubDB.getCurrentAdmin();
    if (!admin) {
      return `
        <section class="page-section">
          <div class="container auth-box">
            <div class="section-header" style="justify-content:center;text-align:center;">
              <div>
                <h2 class="section-title">Panel Administrativo</h2>
                <p class="section-subtitle">Acceso exclusivo para entrenadores y comité del Club Running Carora.</p>
              </div>
            </div>
            <div class="card">
              <form id="form-admin-login" class="stack">
                <div class="form-group">
                  <label for="admin-email">Correo de Administrador</label>
                  <input id="admin-email" class="form-control" type="email" placeholder="msantiagopt@gmail.com" required />
                </div>
                <div class="form-group">
                  <label for="admin-pass">Clave</label>
                  <input id="admin-pass" class="form-control" type="password" placeholder="••••••" required />
                </div>
                <button class="btn btn-navy btn-block" type="submit">Entrar al Panel Admin</button>
              </form>
              <div class="hint-box gold" style="margin-top:16px;">
                Usa tu correo de administrador autorizado (ej: <code>msantiagopt@gmail.com</code>).<br/>
                Si es tu primera vez, crea primero tu cuenta en <strong>Portal Corredor → Registrarme</strong> con ese mismo correo.
              </div>
            </div>
          </div>
        </section>
      `;
    }

    const members = ClubDB.getMembers();
    const payments = ClubDB.getPayments();
    const solventesCount = members.filter((m) => m.solvencyStatus === "SOLVENTE").length;
    const porVerificarCount = payments.filter((p) => p.status === "POR VERIFICAR").length;
    const pendientesCount = members.filter((m) => m.solvencyStatus === "PENDIENTE").length;

    let tabHtml = "";
    if (state.adminTab === "pagos") tabHtml = renderAdminPayments(payments);
    else if (state.adminTab === "corredores") tabHtml = renderAdminMembers(members);
    else if (state.adminTab === "entrenamientos") tabHtml = renderAdminWorkouts(admin);
    else if (state.adminTab === "config") tabHtml = renderAdminConfig();

    return `
      <section class="page-section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Panel del Comité Administrativo</h2>
              <p class="section-subtitle">Sesión activa: <strong>${esc(admin.name)}</strong> (${esc(admin.email)})</p>
            </div>
            <button id="btn-admin-logout" class="btn btn-outline btn-sm" type="button">Salir del panel</button>
          </div>

          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Corredores totales</div>
              <div class="kpi-value">${members.length}</div>
            </div>
            <div class="kpi-card green">
              <div class="kpi-label">Solventes</div>
              <div class="kpi-value">${solventesCount}</div>
            </div>
            <div class="kpi-card amber">
              <div class="kpi-label">Pagos por verificar</div>
              <div class="kpi-value">${porVerificarCount}</div>
            </div>
            <div class="kpi-card red">
              <div class="kpi-label">Pendientes de pago</div>
              <div class="kpi-value">${pendientesCount}</div>
            </div>
          </div>

          <div class="tabs-bar">
            <button class="tab-btn ${state.adminTab === "pagos" ? "active" : ""}" data-admin-tab="pagos" type="button">Pagos y Capturas (${porVerificarCount})</button>
            <button class="tab-btn ${state.adminTab === "corredores" ? "active" : ""}" data-admin-tab="corredores" type="button">Corredores (${members.length})</button>
            <button class="tab-btn ${state.adminTab === "entrenamientos" ? "active" : ""}" data-admin-tab="entrenamientos" type="button">Planificación Semanal</button>
            <button class="tab-btn ${state.adminTab === "config" ? "active" : ""}" data-admin-tab="config" type="button">Configuración</button>
          </div>

          ${tabHtml}
        </div>
      </section>
    `;
  }

  function renderAdminPayments(payments) {
    const filtered =
      state.paymentFilter === "TODOS"
        ? payments
        : payments.filter((p) => p.status === state.paymentFilter);

    return `
      <div class="pills-row">
        ${["POR VERIFICAR", "APROBADO", "RECHAZADO", "TODOS"]
          .map(
            (st) => `
          <button class="pill ${state.paymentFilter === st ? "active" : ""}" data-pay-filter="${st}" type="button">
            ${st === "TODOS" ? "Todos" : st.charAt(0) + st.slice(1).toLowerCase()}
          </button>
        `
          )
          .join("")}
      </div>

      ${
        filtered.length
          ? `<div class="stack">
              ${filtered
                .map(
                  (p) => `
                <div class="pay-card">
                  <div class="pay-thumb" ${p.receiptDataUrl ? `data-view-receipt="${esc(p.id)}" title="Clic para ampliar captura"` : ""}>
                    ${
                      p.receiptDataUrl
                        ? `<img src="${p.receiptDataUrl}" alt="Captura de pago" />`
                        : `Sin captura`
                    }
                  </div>
                  <div class="pay-info">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                      <strong style="font-size:1.05rem;color:var(--navy-900);">${esc(p.memberName)}</strong>
                      ${solvencyBadge(p.status)}
                    </div>
                    <div style="font-size:0.88rem;color:var(--text-muted);">
                      Cédula: ${esc(p.memberCedula)} · <strong>${esc(p.month)}</strong> · $${p.amountUsd} USD
                    </div>
                    <div style="font-size:0.86rem;color:var(--text-muted);margin-top:2px;">
                      ${esc(p.method)} · Ref: <strong>#${esc(p.reference)}</strong> · Fecha: ${esc(ClubDB.formatDateEs(p.paymentDate))}
                    </div>
                    ${p.reviewedBy ? `<div style="font-size:0.78rem;color:var(--text-soft);margin-top:4px;">Revisado por ${esc(p.reviewedBy)} ${p.adminNote ? `— "${esc(p.adminNote)}"` : ""}</div>` : ""}
                  </div>
                  <div class="pay-actions">
                    ${p.receiptDataUrl ? `<button class="btn btn-outline btn-sm" data-view-receipt="${esc(p.id)}" type="button">Ver Captura</button>` : ""}
                    ${
                      p.status !== "APROBADO"
                        ? `<button class="btn btn-green btn-sm" data-approve-pay="${esc(p.id)}" type="button">Aprobar</button>`
                        : ""
                    }
                    ${
                      p.status !== "RECHAZADO"
                        ? `<button class="btn btn-red btn-sm" data-reject-pay="${esc(p.id)}" type="button">Rechazar</button>`
                        : ""
                    }
                  </div>
                </div>
              `
                )
                .join("")}
            </div>`
          : `<div class="empty-state">No hay pagos en este estado.</div>`
      }
    `;
  }

  function renderAdminMembers(members) {
    const q = state.memberSearch.trim().toLowerCase();
    const filtered = members.filter((m) => {
      const matchText =
        !q ||
        (m.fullName || "").toLowerCase().includes(q) ||
        (m.cedula || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q) ||
        (m.phone || "").toLowerCase().includes(q);
      const matchStatus = state.memberFilter === "TODOS" || m.solvencyStatus === state.memberFilter;
      return matchText && matchStatus;
    });

    return `
      <div class="toolbar">
        <input id="member-search" class="form-control search-input" type="search" placeholder="Buscar por nombre, cédula, correo o WhatsApp..." value="${esc(state.memberSearch)}" />
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <select id="member-status-filter" class="form-control" style="width:auto;">
            <option value="TODOS" ${state.memberFilter === "TODOS" ? "selected" : ""}>Todos los estados</option>
            <option value="SOLVENTE" ${state.memberFilter === "SOLVENTE" ? "selected" : ""}>Solventes</option>
            <option value="POR VERIFICAR" ${state.memberFilter === "POR VERIFICAR" ? "selected" : ""}>Por verificar</option>
            <option value="PENDIENTE" ${state.memberFilter === "PENDIENTE" ? "selected" : ""}>Pendientes</option>
          </select>
          <button id="btn-export-csv" class="btn btn-navy btn-sm" type="button">Exportar CSV (Excel)</button>
        </div>
      </div>

      ${
        filtered.length
          ? `<div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Corredor</th>
                    <th>Cédula / WhatsApp</th>
                    <th>Nivel</th>
                    <th>Tiempo en el club</th>
                    <th>Asistencias</th>
                    <th>Solvencia</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map(
                      (m) => `
                    <tr>
                      <td>
                        <strong>${esc(m.fullName)}</strong><br/>
                        <span style="font-size:0.78rem;color:var(--text-soft);">${esc(m.email || "—")}</span>
                      </td>
                      <td>
                        ${esc(m.cedula)}<br/>
                        <span style="font-size:0.78rem;color:var(--text-soft);">${esc(m.phone || "—")}</span>
                      </td>
                      <td>${levelBadge(m.level)}</td>
                      <td>
                        <strong>${esc(ClubDB.formatTenure(m.joinedAt))}</strong><br/>
                        <span style="font-size:0.76rem;color:var(--text-soft);">${m.joinedAt ? `Desde ${esc(ClubDB.formatDateEs(m.joinedAt))}` : "Sin fecha"}</span>
                      </td>
                      <td>
                        <div style="display:flex;align-items:center;gap:8px;">
                          <strong>${m.attendanceCount || 0}</strong>
                          <button class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:0.75rem;" data-add-attendance="${esc(m.id)}" type="button">+1</button>
                        </div>
                      </td>
                      <td>
                        ${solvencyBadge(m.solvencyStatus)}<br/>
                        <span style="font-size:0.74rem;color:var(--text-soft);">Hasta: ${esc(m.lastPaidMonth || "Ninguno")}</span>
                      </td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button class="btn btn-navy btn-sm" data-edit-member="${esc(m.id)}" type="button">Editar</button>
                          <button class="btn btn-outline btn-sm" data-view-member="${esc(m.id)}" type="button">Historial</button>
                        </div>
                      </td>
                    </tr>
                  `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
          : `<div class="empty-state">Aún no hay corredores registrados con ese filtro.</div>`
      }
    `;
  }

  function renderAdminWorkouts(admin) {
    const workouts = ClubDB.getWorkouts();
    const editing = state.editingWorkoutId
      ? workouts.find((w) => w.id === state.editingWorkoutId)
      : null;

    return `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <h3 style="font-size:1.2rem;margin-bottom:6px;">
            ${editing ? "Editar Entrenamiento" : "Publicar Entrenamiento de la Semana"}
          </h3>
          <p class="section-subtitle" style="margin-bottom:14px;">Lo que guardes aquí aparece en vivo en Inicio y en Entrenamientos.</p>

          <form id="form-workout">
            <input type="hidden" id="w-id" value="${esc(editing?.id || "")}" />
            <div class="form-grid">
              <div class="form-group full">
                <label for="w-week">Etiqueta de la semana</label>
                <input id="w-week" class="form-control" type="text" value="${esc(editing?.weekLabel || "Semana actual")}" />
              </div>
              <div class="form-group">
                <label for="w-day">Día *</label>
                <select id="w-day" class="form-control">
                  ${DAYS_LIST.map((d) => `<option value="${d}" ${(editing?.day || "Martes") === d ? "selected" : ""}>${d}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label for="w-time">Hora *</label>
                <input id="w-time" class="form-control" type="text" placeholder="Ej: 6:15 PM" value="${esc(editing?.time || "6:15 PM")}" required />
              </div>
              <div class="form-group full">
                <label for="w-title">Título del entrenamiento *</label>
                <input id="w-title" class="form-control" type="text" placeholder="Ej: Series 8x400m + Fortalecimiento" value="${esc(editing?.title || "")}" required />
              </div>
              <div class="form-group">
                <label for="w-level">Nivel</label>
                <select id="w-level" class="form-control">
                  ${LEVELS_LIST.map((l) => `<option value="${l}" ${(editing?.level || "Todos") === l ? "selected" : ""}>${l}</option>`).join("")}
                </select>
              </div>
              <div class="form-group">
                <label for="w-location">Punto de encuentro</label>
                <input id="w-location" class="form-control" type="text" value="${esc(editing?.location || window.CLUB_CONFIG.meetingPoint)}" />
              </div>
              <div class="form-group full">
                <label for="w-desc">Descripción / Indicaciones</label>
                <textarea id="w-desc" class="form-control" placeholder="Calentamiento, bloques, ritmos, recomendaciones...">${esc(editing?.description || "")}</textarea>
              </div>
            </div>
            <input type="hidden" id="w-coach" value="${esc(editing?.coachName || admin.name)}" />
            <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;">
              <button class="btn btn-gold" type="submit">${editing ? "Guardar Cambios" : "Publicar Entrenamiento"}</button>
              ${editing ? `<button id="btn-cancel-edit-workout" class="btn btn-outline" type="button">Cancelar edición</button>` : ""}
            </div>
          </form>
        </div>

        <div class="stack">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <h3 style="font-size:1.15rem;color:var(--navy-900);">Entrenamientos publicados (${workouts.length})</h3>
            ${
              workouts.length
                ? `<button id="btn-clear-workouts" class="btn btn-outline btn-sm" type="button">Limpiar semana (nuevo lunes)</button>`
                : ""
            }
          </div>
          ${
            workouts.length
              ? workouts.map((w) => renderWorkoutCard(w, true)).join("")
              : `<div class="empty-state">No hay entrenamientos publicados aún.</div>`
          }
        </div>
      </div>
    `;
  }

  function renderAdminConfig() {
    const cfg = window.CLUB_CONFIG;
    return `
      <div class="grid-2" style="align-items:start;">
        <div class="card">
          <h3 style="font-size:1.2rem;margin-bottom:10px;">Administradores autorizados</h3>
          <div class="stack" style="gap:10px;">
            ${(cfg.adminEmails || [])
              .map(
                (email) => `
              <div style="border:1px solid var(--border);border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong>${esc(email)}</strong>
                <span class="badge badge-blue">Admin</span>
              </div>
            `
              )
              .join("")}
          </div>
          <p style="font-size:0.82rem;color:var(--text-soft);margin-top:12px;">
            Puedes agregar más administradores en <code>config.js</code> (lista <code>adminEmails</code>) y en las reglas de Firestore.
          </p>
        </div>

        <div class="card">
          <h3 style="font-size:1.2rem;margin-bottom:10px;">Datos de Pago Móvil</h3>
          <div class="pm-box">
            <div class="pm-row"><span>Banco</span><strong>${esc(cfg.pagoMovil.banco)}</strong></div>
            <div class="pm-row"><span>Teléfono</span><strong>${esc(cfg.pagoMovil.telefono)}</strong></div>
            <div class="pm-row"><span>Cédula / RIF</span><strong>${esc(cfg.pagoMovil.cedulaRif)}</strong></div>
            <div class="pm-row"><span>Titular</span><strong>${esc(cfg.pagoMovil.titular)}</strong></div>
          </div>
          <div class="hint-box">
            <strong>Base de datos en vivo:</strong> Conectada a Firebase (<code>${esc(cfg.firebaseConfig.projectId)}</code>). Todo se guarda en la nube y se actualiza al instante.
          </div>
        </div>
      </div>
    `;
  }

  // ---------- MODALES ----------
  function showReceiptModal(paymentId) {
    const p = ClubDB.getPayments().find((x) => x.id === paymentId);
    if (!p || !p.receiptDataUrl) {
      showToast("Este pago no tiene captura adjunta.", "info");
      return;
    }
    const isAdmin = ClubDB.isAdmin();
    openModal(
      `Captura de Pago — ${p.memberName}`,
      `
        <div style="text-align:center;">
          <img class="lightbox-img" src="${p.receiptDataUrl}" alt="Comprobante de pago" />
          <div style="margin-top:14px;font-size:0.9rem;color:var(--text-muted);">
            <strong>${esc(p.month)}</strong> · $${p.amountUsd} USD · ${esc(p.method)} · Ref: <strong>#${esc(p.reference)}</strong> · Fecha: ${esc(ClubDB.formatDateEs(p.paymentDate))}
          </div>
          <div style="margin-top:10px;">${solvencyBadge(p.status)}</div>
          ${
            isAdmin
              ? `<div style="display:flex;justify-content:center;gap:10px;margin-top:16px;flex-wrap:wrap;">
                  ${p.status !== "APROBADO" ? `<button class="btn btn-green" data-modal-approve="${esc(p.id)}" type="button">Aprobar Pago</button>` : ""}
                  ${p.status !== "RECHAZADO" ? `<button class="btn btn-red" data-modal-reject="${esc(p.id)}" type="button">Rechazar Pago</button>` : ""}
                </div>`
              : ""
          }
        </div>
      `
    );
  }

  function showEditMemberModal(memberId) {
    const m = ClubDB.getMembers().find((x) => x.id === memberId);
    if (!m) return;
    const tenurePreview = m.joinedAt ? ClubDB.formatTenure(m.joinedAt) : "Por asignar (Admin)";
    openModal(
      `Editar Corredor — ${m.fullName}`,
      `
        <form id="form-edit-member" data-member-id="${esc(m.id)}" class="stack">
          <div class="form-grid">
            <div class="form-group full">
              <label for="em-joined">Fecha de ingreso al club (Tiempo en el club)</label>
              <input id="em-joined" class="form-control" type="date" value="${esc(m.joinedAt || "")}" />
              <div id="em-tenure-preview" style="font-size:0.8rem;color:var(--text-soft);">
                Tiempo calculado: <strong>${esc(tenurePreview)}</strong>
              </div>
            </div>
            <div class="form-group">
              <label for="em-level">Nivel</label>
              <select id="em-level" class="form-control">
                ${MEMBER_LEVELS.map((l) => `<option value="${esc(l)}" ${m.level === l ? "selected" : ""}>${esc(l)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label for="em-solvency">Estado de solvencia</label>
              <select id="em-solvency" class="form-control">
                ${["SOLVENTE", "POR VERIFICAR", "PENDIENTE"]
                  .map((s) => `<option value="${s}" ${m.solvencyStatus === s ? "selected" : ""}>${s}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-group full">
              <label for="em-paid-until">Solvente hasta (mes)</label>
              <select id="em-paid-until" class="form-control">
                <option value="Ninguno" ${!m.lastPaidMonth || m.lastPaidMonth === "Ninguno" ? "selected" : ""}>Ninguno</option>
                ${MONTHS_LIST.map((mo) => `<option value="${esc(mo)}" ${m.lastPaidMonth === mo ? "selected" : ""}>${esc(mo)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px;">
            <button class="btn btn-outline" type="button" data-close-modal>Cancelar</button>
            <button class="btn btn-gold" type="submit">Guardar cambios</button>
          </div>
        </form>
      `
    );

    const joinedInput = document.getElementById("em-joined");
    const previewEl = document.getElementById("em-tenure-preview");
    if (joinedInput && previewEl) {
      joinedInput.addEventListener("input", () => {
        const val = joinedInput.value;
        previewEl.innerHTML = `Tiempo calculado: <strong>${esc(val ? ClubDB.formatTenure(val) : "Por asignar (Admin)")}</strong>`;
      });
    }

    const editForm = document.getElementById("form-edit-member");
    if (editForm) {
      editForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = editForm.querySelector("button[type=submit]");
        btn.disabled = true;
        try {
          await ClubDB.updateMember(m.id, {
            joinedAt: document.getElementById("em-joined").value || "",
            level: document.getElementById("em-level").value,
            solvencyStatus: document.getElementById("em-solvency").value,
            lastPaidMonth: document.getElementById("em-paid-until").value,
          });
          showToast(`Datos de ${m.fullName} actualizados.`, "success");
          closeModal();
        } catch (err) {
          btn.disabled = false;
          showToast(err.message, "error");
        }
      });
    }
  }

  function showMemberHistoryModal(memberId) {
    const m = ClubDB.getMembers().find((x) => x.id === memberId);
    if (!m) return;
    const pays = ClubDB.getPayments(m.id);

    openModal(
      `Historial de ${m.fullName}`,
      `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:16px;">
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:var(--text-soft);text-transform:uppercase;">Cédula / Correo</div>
            <strong>${esc(m.cedula)}</strong><br/>
            <span style="font-size:0.8rem;color:var(--text-soft);">${esc(m.email || "—")}</span>
          </div>
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:var(--text-soft);text-transform:uppercase;">Tiempo en el club</div>
            <strong>${esc(ClubDB.formatTenure(m.joinedAt))}</strong><br/>
            <span style="font-size:0.8rem;color:var(--text-soft);">${m.joinedAt ? `Desde ${esc(ClubDB.formatDateEs(m.joinedAt))}` : "Sin fecha"}</span>
          </div>
          <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:10px;">
            <div style="font-size:0.74rem;color:var(--text-soft);text-transform:uppercase;">Asistencias / Estado</div>
            <strong>${m.attendanceCount || 0} sesiones</strong><br/>
            ${solvencyBadge(m.solvencyStatus)}
          </div>
        </div>
        <h4 style="margin-bottom:10px;">Pagos reportados (${pays.length})</h4>
        ${
          pays.length
            ? `<div class="stack" style="gap:10px;">
                ${pays
                  .map(
                    (p) => `
                  <div style="border:1px solid var(--border);border-radius:10px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div>
                      <strong>${esc(p.month)}</strong> · $${p.amountUsd} USD · ${esc(p.method)}<br/>
                      <span style="font-size:0.82rem;color:var(--text-soft);">Ref #${esc(p.reference)} · ${esc(ClubDB.formatDateEs(p.paymentDate))}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;">
                      ${solvencyBadge(p.status)}
                      ${p.receiptDataUrl ? `<button class="btn btn-outline btn-sm" data-view-receipt="${esc(p.id)}" type="button">Ver captura</button>` : ""}
                    </div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
            : `<div class="empty-state" style="padding:22px;">Este corredor aún no ha reportado pagos.</div>`
        }
      `
    );
  }

  // ---------- RENDER + EVENTOS ----------
  function render() {
    const activeEl = document.activeElement;
    const wasSearchFocused = activeEl && activeEl.id === "member-search";
    const searchPos = wasSearchFocused ? activeEl.selectionStart : null;

    if (state.view === "inicio") root.innerHTML = renderInicio();
    else if (state.view === "entrenamientos") root.innerHTML = renderEntrenamientos();
    else if (state.view === "portal") root.innerHTML = renderPortal();
    else if (state.view === "admin") root.innerHTML = renderAdmin();
    bindViewEvents();

    if (wasSearchFocused) {
      const next = document.getElementById("member-search");
      if (next) {
        next.focus();
        if (searchPos !== null) next.setSelectionRange(searchPos, searchPos);
      }
    }
  }

  async function handleReviewPayment(paymentId, decision) {
    const admin = ClubDB.getCurrentAdmin();
    if (!admin) return;
    let note = "";
    if (decision === "RECHAZADO") {
      const typed = window.prompt("Motivo del rechazo (opcional):", "Referencia no encontrada");
      if (typed === null) return;
      note = typed;
    } else {
      note = "Verificado por el comité.";
    }
    try {
      await ClubDB.reviewPayment(paymentId, decision, note, admin.name);
      showToast(
        decision === "APROBADO" ? "Pago aprobado y corredor marcado como SOLVENTE" : "Pago marcado como RECHAZADO",
        decision === "APROBADO" ? "success" : "info"
      );
      closeModal();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function bindViewEvents() {
    root.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => navigate(el.dataset.nav));
    });
    root.querySelectorAll("[data-go-register]").forEach((el) => {
      el.addEventListener("click", () => navigate("portal", { portalAuthTab: "register" }));
    });
    root.querySelectorAll("[data-go-admin-workouts]").forEach((el) => {
      el.addEventListener("click", () => navigate("admin", { adminTab: "entrenamientos" }));
    });

    root.querySelectorAll("[data-workout-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.workoutFilter = btn.dataset.workoutFilter;
        render();
      });
    });

    root.querySelectorAll("[data-portal-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.portalAuthTab = btn.dataset.portalTab;
        render();
      });
    });

    const loginForm = document.getElementById("form-member-login");
    if (loginForm) {
      loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = loginForm.querySelector("button[type=submit]");
        btn.disabled = true;
        btn.textContent = "Ingresando...";
        try {
          await ClubDB.loginMember(
            document.getElementById("login-id").value,
            document.getElementById("login-pass").value
          );
          showToast("¡Bienvenido al Portal!", "success");
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Entrar a mi Portal";
          showToast(err.message, "error");
        }
      });
    }

    const regForm = document.getElementById("form-member-register");
    if (regForm) {
      regForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = regForm.querySelector("button[type=submit]");
        btn.disabled = true;
        btn.textContent = "Creando cuenta...";
        try {
          const m = await ClubDB.registerMember({
            fullName: document.getElementById("reg-name").value,
            cedula: document.getElementById("reg-cedula").value,
            phone: document.getElementById("reg-phone").value,
            email: document.getElementById("reg-email").value,
            password: document.getElementById("reg-password").value,
            level: document.getElementById("reg-level").value,
          });
          showToast(`Cuenta creada. ¡Bienvenido al club, ${m.fullName}!`, "success");
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Crear mi cuenta en el Club";
          showToast(err.message, "error");
        }
      });
    }

    const memLogout = document.getElementById("btn-member-logout");
    if (memLogout) {
      memLogout.addEventListener("click", async () => {
        await ClubDB.logout();
        state.pendingReceipt = { dataUrl: "", name: "" };
        showToast("Sesión cerrada.", "info");
      });
    }

    root.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => copyText(btn.dataset.copy, btn.dataset.copyLabel));
    });

    const payFile = document.getElementById("pay-file");
    if (payFile) {
      payFile.addEventListener("change", async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const res = await ClubDB.compressReceiptImage(file);
          state.pendingReceipt = res;
          showToast("Captura cargada correctamente.", "success");
          render();
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    }

    const payMonthSel = document.getElementById("pay-month");
    const payCountSel = document.getElementById("pay-count");
    const paySummary = document.getElementById("pay-coverage-summary");
    if (payMonthSel && payCountSel && paySummary) {
      const updateSummary = () => {
        const cov = ClubDB.getCoveredMonthsLabel(payMonthSel.value, payCountSel.value);
        paySummary.innerHTML = `<strong>Total a pagar: $${cov.amountUsd} USD</strong> · Cubre: ${esc(cov.label)}`;
      };
      payMonthSel.addEventListener("change", updateSummary);
      payCountSel.addEventListener("change", updateSummary);
      updateSummary();
    }

    const payForm = document.getElementById("form-payment-report");
    if (payForm) {
      payForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = payForm.querySelector("button[type=submit]");
        btn.disabled = true;
        btn.textContent = "Enviando reporte...";
        try {
          await ClubDB.submitPayment({
            startMonth: document.getElementById("pay-month").value,
            monthsCount: parseInt(document.getElementById("pay-count").value, 10) || 1,
            method: document.getElementById("pay-method").value,
            reference: document.getElementById("pay-ref").value,
            paymentDate: document.getElementById("pay-date").value,
            receiptDataUrl: state.pendingReceipt.dataUrl,
            receiptName: state.pendingReceipt.name,
          });
          state.pendingReceipt = { dataUrl: "", name: "" };
          showToast("Pago reportado. Queda POR VERIFICAR por el comité.", "success");
          render();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Enviar Reporte de Pago";
          showToast(err.message, "error");
        }
      });
    }

    root.querySelectorAll("[data-view-receipt]").forEach((el) => {
      el.addEventListener("click", () => showReceiptModal(el.dataset.viewReceipt));
    });

    const adminLoginForm = document.getElementById("form-admin-login");
    if (adminLoginForm) {
      adminLoginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = adminLoginForm.querySelector("button[type=submit]");
        btn.disabled = true;
        btn.textContent = "Verificando...";
        try {
          await ClubDB.loginAdmin(
            document.getElementById("admin-email").value,
            document.getElementById("admin-pass").value
          );
          showToast("Bienvenido al Panel Admin", "success");
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Entrar al Panel Admin";
          showToast(err.message, "error");
        }
      });
    }

    const adminLogout = document.getElementById("btn-admin-logout");
    if (adminLogout) {
      adminLogout.addEventListener("click", async () => {
        await ClubDB.logout();
        showToast("Saliste del Panel Admin.", "info");
      });
    }

    root.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminTab = btn.dataset.adminTab;
        state.editingWorkoutId = null;
        render();
      });
    });

    root.querySelectorAll("[data-pay-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.paymentFilter = btn.dataset.payFilter;
        render();
      });
    });

    root.querySelectorAll("[data-approve-pay]").forEach((btn) => {
      btn.addEventListener("click", () => handleReviewPayment(btn.dataset.approvePay, "APROBADO"));
    });
    root.querySelectorAll("[data-reject-pay]").forEach((btn) => {
      btn.addEventListener("click", () => handleReviewPayment(btn.dataset.rejectPay, "RECHAZADO"));
    });

    const memberSearch = document.getElementById("member-search");
    if (memberSearch) {
      memberSearch.addEventListener("input", (e) => {
        state.memberSearch = e.target.value;
        render();
      });
    }
    const memberFilter = document.getElementById("member-status-filter");
    if (memberFilter) {
      memberFilter.addEventListener("change", (e) => {
        state.memberFilter = e.target.value;
        render();
      });
    }

    const exportBtn = document.getElementById("btn-export-csv");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        ClubDB.exportMembersCsv();
        showToast("CSV descargado correctamente.", "success");
      });
    }

    root.querySelectorAll("[data-add-attendance]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await ClubDB.incrementAttendance(btn.dataset.addAttendance);
          showToast("Asistencia sumada correctamente.", "success");
        } catch (err) {
          btn.disabled = false;
          showToast(err.message, "error");
        }
      });
    });

    root.querySelectorAll("[data-edit-member]").forEach((btn) => {
      btn.addEventListener("click", () => showEditMemberModal(btn.dataset.editMember));
    });

    root.querySelectorAll("[data-view-member]").forEach((btn) => {
      btn.addEventListener("click", () => showMemberHistoryModal(btn.dataset.viewMember));
    });

    const wForm = document.getElementById("form-workout");
    if (wForm) {
      wForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = wForm.querySelector("button[type=submit]");
        btn.disabled = true;
        try {
          await ClubDB.saveWorkout({
            id: document.getElementById("w-id").value || undefined,
            weekLabel: document.getElementById("w-week").value,
            day: document.getElementById("w-day").value,
            time: document.getElementById("w-time").value,
            title: document.getElementById("w-title").value,
            level: document.getElementById("w-level").value,
            location: document.getElementById("w-location").value,
            coachName: document.getElementById("w-coach").value,
            description: document.getElementById("w-desc").value,
          });
          showToast(state.editingWorkoutId ? "Entrenamiento actualizado." : "Entrenamiento publicado.", "success");
          state.editingWorkoutId = null;
          render();
        } catch (err) {
          btn.disabled = false;
          showToast(err.message, "error");
        }
      });
    }

    const cancelEditW = document.getElementById("btn-cancel-edit-workout");
    if (cancelEditW) {
      cancelEditW.addEventListener("click", () => {
        state.editingWorkoutId = null;
        render();
      });
    }

    root.querySelectorAll("[data-edit-workout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.editingWorkoutId = btn.dataset.editWorkout;
        render();
        window.scrollTo({ top: 180, behavior: "smooth" });
      });
    });

    root.querySelectorAll("[data-delete-workout]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm("¿Eliminar este entrenamiento?")) return;
        try {
          await ClubDB.deleteWorkout(btn.dataset.deleteWorkout);
          showToast("Entrenamiento eliminado.", "info");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    const clearWorkoutsBtn = document.getElementById("btn-clear-workouts");
    if (clearWorkoutsBtn) {
      clearWorkoutsBtn.addEventListener("click", async () => {
        if (!window.confirm("¿Borrar todos los entrenamientos actuales para empezar la nueva semana?")) return;
        try {
          await ClubDB.clearWorkouts();
          state.editingWorkoutId = null;
          showToast("Semana limpiada. Ya puedes cargar los nuevos entrenamientos.", "success");
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    }
  }

  // ---------- EVENTOS GLOBALES ----------
  document.querySelectorAll("header .nav-btn, header .brand").forEach((btn) => {
    btn.addEventListener("click", () => navigate(btn.dataset.nav));
  });

  document.getElementById("mobile-menu-toggle").addEventListener("click", () => {
    navLinks.classList.toggle("open");
  });

  const dismissBtn = document.getElementById("dismiss-banner");
  if (dismissBtn) {
    dismissBtn.addEventListener("click", () => {
      document.getElementById("draft-banner")?.classList.add("hidden");
    });
  }

  document.getElementById("modal-close").addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  modalBody.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-modal]")) return closeModal();
    const viewBtn = e.target.closest("[data-view-receipt]");
    if (viewBtn) return showReceiptModal(viewBtn.dataset.viewReceipt);
    const approveBtn = e.target.closest("[data-modal-approve]");
    if (approveBtn) return handleReviewPayment(approveBtn.dataset.modalApprove, "APROBADO");
    const rejectBtn = e.target.closest("[data-modal-reject]");
    if (rejectBtn) return handleReviewPayment(rejectBtn.dataset.modalReject, "RECHAZADO");
  });

  // Suscripción en vivo a Firebase
  ClubDB.subscribe(() => render());

  // Render inicial
  render();
})();
