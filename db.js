// ============================================================
// CAPA DE BASE DE DATOS EN LA NUBE (FIREBASE AUTH + FIRESTORE)
// Proyecto: club-running-carora
// ============================================================

(function () {
  const cfg = window.CLUB_CONFIG;

  const SPANISH_MONTHS = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
  ];

  // Lista de meses desde Noviembre 2026 hasta Diciembre 2028
  const MONTHS_LIST = [];
  for (let y = 2026; y <= 2028; y++) {
    const startM = y === 2026 ? 10 : 0;
    for (let m = startM; m < 12; m++) {
      MONTHS_LIST.push(`${SPANISH_MONTHS[m]} ${y}`);
    }
  }

  const DAY_ORDER = {
    Lunes: 1,
    Martes: 2,
    Miércoles: 3,
    Jueves: 4,
    Viernes: 5,
    Sábado: 6,
    Domingo: 7,
  };

  function normalizeLevel(level) {
    if (level === "3K Principiantes" || level === "3K Principiante") return "Principiante";
    if (level === "5K Intermedio") return "Intermedio";
    if (level === "10K+ Fondistas" || level === "10K+ Fondista") return "Avanzado";
    return level || "Principiante";
  }

  function isAdminEmail(email) {
    const clean = String(email || "").trim().toLowerCase();
    return (cfg.adminEmails || []).map((e) => e.trim().toLowerCase()).includes(clean);
  }

  function getCoveredMonthsLabel(startMonth, monthsCount) {
    const count = Math.max(1, Math.min(12, parseInt(monthsCount, 10) || 1));
    const parts = String(startMonth || "Diciembre 2026").trim().split(/\s+/);
    let mIdx = SPANISH_MONTHS.indexOf(parts[0]);
    let year = parseInt(parts[1], 10);
    if (mIdx === -1 || isNaN(year)) {
      mIdx = 11;
      year = 2026;
    }
    const startLabel = `${SPANISH_MONTHS[mIdx]} ${year}`;
    const endTotal = mIdx + (count - 1);
    const endMonthIdx = endTotal % 12;
    const endYear = year + Math.floor(endTotal / 12);
    const endMonth = `${SPANISH_MONTHS[endMonthIdx]} ${endYear}`;
    const fee = cfg.monthlyFeeUsd || 2;
    const amountUsd = count * fee;
    const label =
      count === 1
        ? startLabel
        : `${startLabel} – ${endMonth} (${count} meses)`;
    return { label, endMonth, amountUsd, count };
  }

  function formatTenure(joinedAt) {
    if (!joinedAt) return "Por asignar (Admin)";
    const start = new Date(joinedAt + "T00:00:00");
    const now = new Date();
    const diffMs = now - start;
    if (isNaN(start.getTime()) || diffMs < 86400000) return "Recién ingresado";

    const totalDays = Math.floor(diffMs / 86400000);
    if (totalDays < 30) {
      return totalDays === 1 ? "1 día" : `${totalDays} días`;
    }

    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    if (now.getDate() < start.getDate()) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    if (years >= 1) {
      const yTxt = years === 1 ? "1 año" : `${years} años`;
      if (months <= 0) return yTxt;
      const mTxt = months === 1 ? "1 mes" : `${months} meses`;
      return `${yTxt} y ${mTxt}`;
    }

    return months === 1 ? "1 mes" : `${months} meses`;
  }

  function formatDateEs(dateStr) {
    if (!dateStr) return "—";
    const clean = String(dateStr).split("T")[0];
    const parts = clean.split("-");
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  // Comprime imágenes a JPEG (máx. 800px ancho) para guardarlas gratis en Firestore
  function compressReceiptImage(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve({ dataUrl: "", name: "" });
      if (!file.type.startsWith("image/")) {
        return reject(new Error("Solo se permiten imágenes (JPG, PNG, WEBP)."));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error("El archivo de imagen no es válido."));
        img.onload = () => {
          const maxW = 800;
          let w = img.width;
          let h = img.height;
          if (w > maxW) {
            h = Math.round((h * maxW) / w);
            w = maxW;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            dataUrl: canvas.toDataURL("image/jpeg", 0.72),
            name: file.name,
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function mapAuthError(err) {
    const code = (err && err.code) || "";
    switch (code) {
      case "auth/email-already-in-use":
        return "Ese correo ya está registrado. Intenta iniciar sesión.";
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Correo o clave incorrectos.";
      case "auth/weak-password":
        return "La clave debe tener al menos 6 caracteres.";
      case "auth/invalid-email":
        return "Ingresa un correo electrónico válido.";
      case "auth/too-many-requests":
        return "Demasiados intentos seguidos. Espera un momento e intenta de nuevo.";
      case "auth/operation-not-allowed":
        return "El inicio de sesión con correo no estaba activado en Firebase.";
      case "permission-denied":
        return "Sin permisos en Firestore. Revisa las reglas de seguridad de la base de datos.";
      default:
        return (err && err.message) || "Ocurrió un error inesperado.";
    }
  }

  // ---------- INICIALIZAR FIREBASE ----------
  if (!firebase.apps.length) {
    firebase.initializeApp(cfg.firebaseConfig);
  }
  const auth = firebase.auth();
  const db = firebase.firestore();

  // Caché reactiva en memoria
  const cache = {
    authReady: false,
    user: null,
    currentMember: null,
    isAdmin: false,
    members: [],
    payments: [],
    workouts: [],
    error: null,
  };

  const listeners = new Set();
  function notify() {
    listeners.forEach((fn) => {
      try {
        fn(cache);
      } catch (e) {
        console.error("Listener error:", e);
      }
    });
  }

  // Suscripciones activas
  let unsubMemberDoc = null;
  let unsubMembersAll = null;
  let unsubPayments = null;

  function clearUserSubscriptions() {
    if (unsubMemberDoc) { unsubMemberDoc(); unsubMemberDoc = null; }
    if (unsubMembersAll) { unsubMembersAll(); unsubMembersAll = null; }
    if (unsubPayments) { unsubPayments(); unsubPayments = null; }
  }

  // Suscripción pública a entrenamientos
  db.collection("workouts").onSnapshot(
    (snap) => {
      cache.workouts = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (DAY_ORDER[a.day] || 99) - (DAY_ORDER[b.day] || 99));
      cache.error = null;
      notify();
    },
    (err) => {
      console.warn("Error leyendo entrenamientos:", err);
      cache.error = mapAuthError(err);
      notify();
    }
  );

  function startAdminSubscriptions() {
    if (!unsubMembersAll) {
      unsubMembersAll = db.collection("members").onSnapshot(
        (snap) => {
          cache.members = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.fullName || "").localeCompare(b.fullName || ""));
          notify();
        },
        (err) => {
          console.warn("Error leyendo corredores:", err);
          notify();
        }
      );
    }
    if (unsubPayments) {
      unsubPayments();
      unsubPayments = null;
    }
    unsubPayments = db.collection("payments").onSnapshot(
      (snap) => {
        cache.payments = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        notify();
      },
      (err) => {
        console.warn("Error leyendo pagos (admin):", err);
        notify();
      }
    );
  }

  function startRunnerPaymentSubscription(uid) {
    if (unsubMembersAll) {
      unsubMembersAll();
      unsubMembersAll = null;
    }
    cache.members = [];
    if (unsubPayments) {
      unsubPayments();
      unsubPayments = null;
    }
    // Se ordena del lado del cliente para no requerir índice compuesto en Firestore
    unsubPayments = db
      .collection("payments")
      .where("memberId", "==", uid)
      .onSnapshot(
        (snap) => {
          cache.payments = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
          notify();
        },
        (err) => {
          console.warn("Error leyendo mis pagos:", err);
          notify();
        }
      );
  }

  auth.onAuthStateChanged(async (user) => {
    clearUserSubscriptions();
    cache.user = user;
    cache.currentMember = null;
    cache.isAdmin = false;
    cache.members = [];
    cache.payments = [];

    if (!user) {
      cache.authReady = true;
      notify();
      return;
    }

    const adminByEmail = isAdminEmail(user.email);
    cache.isAdmin = adminByEmail;

    if (adminByEmail) {
      startAdminSubscriptions();
    } else {
      startRunnerPaymentSubscription(user.uid);
    }

    unsubMemberDoc = db
      .collection("members")
      .doc(user.uid)
      .onSnapshot(
        async (doc) => {
          if (doc.exists) {
            cache.currentMember = { id: doc.id, ...doc.data() };
            const shouldBeAdmin = adminByEmail || cache.currentMember.role === "admin";
            if (shouldBeAdmin && !cache.isAdmin) {
              cache.isAdmin = true;
              startAdminSubscriptions();
            }
          } else if (adminByEmail) {
            // Si el admin entró por primera vez y aún no tiene ficha de corredor, la creamos básica
            const fallbackProfile = {
              fullName: user.displayName || "Administrador",
              cedula: "Por completar",
              phone: "",
              email: (user.email || "").toLowerCase(),
              level: "Avanzado",
              joinedAt: "",
              attendanceCount: 0,
              lastAttendanceAt: "",
              solvencyStatus: "SOLVENTE",
              lastPaidMonth: "Ninguno",
              role: "admin",
              createdAt: new Date().toISOString(),
            };
            try {
              await db.collection("members").doc(user.uid).set(fallbackProfile);
            } catch (e) {
              console.warn("No se pudo crear perfil base de admin:", e);
            }
          }
          cache.authReady = true;
          notify();
        },
        (err) => {
          console.warn("Error leyendo perfil propio:", err);
          cache.authReady = true;
          notify();
        }
      );

    cache.authReady = true;
    notify();
  });

  // ---------- API PÚBLICA ----------
  window.ClubDB = {
    MONTHS_LIST,
    getCoveredMonthsLabel,
    formatTenure,
    formatDateEs,
    compressReceiptImage,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    isReady() {
      return cache.authReady;
    },

    isAdmin() {
      return cache.isAdmin;
    },

    getLastError() {
      return cache.error;
    },

    getCurrentUser() {
      return cache.user;
    },

    getCurrentMember() {
      return cache.currentMember;
    },

    getCurrentAdmin() {
      if (!cache.isAdmin || !cache.user) return null;
      return {
        name: (cache.currentMember && cache.currentMember.fullName) || "Administrador",
        email: cache.user.email,
      };
    },

    getMembers() {
      return cache.members.slice();
    },

    getPayments(filterMemberId) {
      if (!filterMemberId) return cache.payments.slice();
      return cache.payments.filter((p) => p.memberId === filterMemberId);
    },

    getWorkouts() {
      return cache.workouts.slice();
    },

    async registerMember(payload) {
      const fullName = (payload.fullName || "").trim();
      const cedula = (payload.cedula || "").trim().toUpperCase();
      const phone = (payload.phone || "").trim();
      const email = (payload.email || "").trim().toLowerCase();
      const password = payload.password || "";

      if (!fullName || !cedula || !email || !password) {
        throw new Error("Por favor completa los campos obligatorios.");
      }
      if (!email.includes("@")) {
        throw new Error("Ingresa un correo electrónico válido.");
      }
      if (password.length < 6) {
        throw new Error("La clave debe tener al menos 6 caracteres.");
      }

      try {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        const uid = cred.user.uid;
        const member = {
          fullName,
          cedula,
          phone,
          email,
          level: normalizeLevel(payload.level || "Principiante"),
          joinedAt: "",
          attendanceCount: 0,
          lastAttendanceAt: "",
          solvencyStatus: "PENDIENTE",
          lastPaidMonth: "Ninguno",
          role: isAdminEmail(email) ? "admin" : "runner",
          createdAt: new Date().toISOString(),
        };
        await db.collection("members").doc(uid).set(member);
        return { id: uid, ...member };
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async loginMember(email, password) {
      const emailClean = (email || "").trim().toLowerCase();
      if (!emailClean || !password) {
        throw new Error("Ingresa tu correo y clave.");
      }
      try {
        const cred = await auth.signInWithEmailAndPassword(emailClean, password);
        return cred.user;
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async loginAdmin(email, password) {
      const emailClean = (email || "").trim().toLowerCase();
      if (!emailClean || !password) {
        throw new Error("Ingresa tu correo y clave de administrador.");
      }
      try {
        const cred = await auth.signInWithEmailAndPassword(emailClean, password);
        const uid = cred.user.uid;
        let allowed = isAdminEmail(emailClean);
        if (!allowed) {
          const doc = await db.collection("members").doc(uid).get();
          allowed = doc.exists && doc.data().role === "admin";
        }
        if (!allowed) {
          await auth.signOut();
          throw new Error("Esta cuenta no tiene permisos de administrador.");
        }
        return { email: cred.user.email, uid };
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async logout() {
      await auth.signOut();
    },

    async logoutMember() {
      await auth.signOut();
    },

    async logoutAdmin() {
      await auth.signOut();
    },

    async updateMember(memberId, patch) {
      try {
        await db.collection("members").doc(memberId).update(patch);
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async incrementAttendance(memberId) {
      try {
        const today = new Date().toISOString().split("T")[0];
        await db
          .collection("members")
          .doc(memberId)
          .update({
            attendanceCount: firebase.firestore.FieldValue.increment(1),
            lastAttendanceAt: today,
          });
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async submitPayment(payload) {
      const member = cache.currentMember;
      const user = cache.user;
      if (!user || !member) {
        throw new Error("Debes iniciar sesión como corredor.");
      }
      if (!payload.reference || !payload.reference.trim()) {
        throw new Error("Por favor ingresa el número de referencia del pago.");
      }

      const startMonth = payload.startMonth || payload.month || "Diciembre 2026";
      const coverage = getCoveredMonthsLabel(startMonth, payload.monthsCount || 1);

      const payment = {
        memberId: user.uid,
        memberName: member.fullName,
        memberCedula: member.cedula,
        startMonth,
        monthsCount: coverage.count,
        month: coverage.label,
        endMonth: coverage.endMonth,
        amountUsd: coverage.amountUsd,
        method: payload.method,
        reference: payload.reference.trim(),
        paymentDate: payload.paymentDate || new Date().toISOString().split("T")[0],
        receiptDataUrl: payload.receiptDataUrl || "",
        receiptName: payload.receiptName || "",
        status: "POR VERIFICAR",
        adminNote: "",
        reviewedBy: "",
        reviewedAt: "",
        createdAt: new Date().toISOString(),
      };

      try {
        const docRef = await db.collection("payments").add(payment);
        await db.collection("members").doc(user.uid).update({
          solvencyStatus: "POR VERIFICAR",
        });
        return { id: docRef.id, ...payment };
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async reviewPayment(paymentId, decision, adminNote, adminName) {
      const pay = cache.payments.find((p) => p.id === paymentId);
      if (!pay) throw new Error("Pago no encontrado.");

      try {
        await db.collection("payments").doc(paymentId).update({
          status: decision,
          adminNote: (adminNote || "").trim(),
          reviewedBy: adminName || "Admin",
          reviewedAt: new Date().toISOString(),
        });

        if (decision === "APROBADO") {
          await db.collection("members").doc(pay.memberId).update({
            solvencyStatus: "SOLVENTE",
            lastPaidMonth: pay.endMonth || pay.month,
          });
        } else {
          const otherPending = cache.payments.some(
            (p) => p.id !== paymentId && p.memberId === pay.memberId && p.status === "POR VERIFICAR"
          );
          await db.collection("members").doc(pay.memberId).update({
            solvencyStatus: otherPending ? "POR VERIFICAR" : "PENDIENTE",
          });
        }
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async saveWorkout(payload) {
      if (!payload.title.trim() || !payload.day || !payload.time.trim()) {
        throw new Error("Completa al menos el día, hora y título del entrenamiento.");
      }

      const data = {
        weekLabel: payload.weekLabel.trim() || "Semana actual",
        day: payload.day,
        time: payload.time.trim(),
        title: payload.title.trim(),
        level: normalizeLevel(payload.level || "Todos"),
        location: payload.location.trim() || cfg.meetingPoint,
        coachName: payload.coachName || "Entrenador",
        description: (payload.description || "").trim(),
        updatedAt: new Date().toISOString(),
      };

      try {
        if (payload.id) {
          await db.collection("workouts").doc(payload.id).update(data);
          return { id: payload.id, ...data };
        }
        data.createdAt = new Date().toISOString();
        const ref = await db.collection("workouts").add(data);
        return { id: ref.id, ...data };
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async deleteWorkout(workoutId) {
      try {
        await db.collection("workouts").doc(workoutId).delete();
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    async clearWorkouts() {
      try {
        const snap = await db.collection("workouts").get();
        if (snap.empty) return;
        const batch = db.batch();
        snap.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      } catch (err) {
        throw new Error(mapAuthError(err));
      }
    },

    exportMembersCsv() {
      const members = this.getMembers();
      const headers = [
        "Nombre Completo",
        "Cedula",
        "WhatsApp",
        "Correo",
        "Nivel",
        "Fecha Ingreso",
        "Tiempo en el Club",
        "Asistencias",
        "Estado Solvencia",
        "Solvente Hasta",
      ];
      const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const rows = members.map((m) =>
        [
          m.fullName,
          m.cedula,
          m.phone,
          m.email,
          m.level,
          m.joinedAt,
          formatTenure(m.joinedAt),
          m.attendanceCount || 0,
          m.solvencyStatus,
          m.lastPaidMonth,
        ]
          .map(escapeCell)
          .join(",")
      );
      const csv = "\uFEFF" + [headers.map(escapeCell).join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Base_Datos_Club_Running_Carora.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
  };
})();
