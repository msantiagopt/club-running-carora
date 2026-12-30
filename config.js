// ============================================================
// CONFIGURACIÓN CENTRAL - CLUB RUNNING CARORA
// Edita estos datos cuando tengas la información oficial.
// ============================================================

window.CLUB_CONFIG = {
  name: "Club Running Carora",
  shortName: "CRC",
  tagline: "Más que correr, somos comunidad",
  location: "Carora, Estado Lara",
  meetingPoint: "Farmatodo Carora",
  monthlyFeeUsd: 2,
  instagram: "@clubrunningcarora",

  // Datos de Pago Móvil oficiales del Club Running Carora
  pagoMovil: {
    banco: "0108 - Banco Provincial",
    telefono: "0414-6484314",
    cedulaRif: "V-17.343.264",
    titular: "Deivis Mendoza",
  },

  // Correos autorizados como Administradores (agrega aquí el correo de Deivis cuando quieras)
  adminEmails: [
    "msantiagopt@gmail.com",
    // "correo-de-deivis@gmail.com",
  ],

  // Modo de base de datos conectado a Firebase
  mode: "firebase",

  // Configuración oficial del proyecto Firebase "club-running-carora"
  firebaseConfig: {
    apiKey: "AIzaSyB2iyFL_ntsFpbR_Qoe9wWtU3KNPDVAO7I",
    authDomain: "club-running-carora.firebaseapp.com",
    projectId: "club-running-carora",
    storageBucket: "club-running-carora.firebasestorage.app",
    messagingSenderId: "191183453370",
    appId: "1:191183453370:web:f08fc42bd48c75babc5683",
  },
};
