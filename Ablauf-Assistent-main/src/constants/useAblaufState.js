// src/composables/useAblaufState.js
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, unref } from 'vue';
import { initializeApp } from "firebase/app";
import { getAuth, signInWithCustomToken, signInAnonymously } from "firebase/auth";
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";

// Wir definieren den globalen State außerhalb der Funktion, 
// damit er über alle Komponenten hinweg synchron bleibt ("Global State Share")
const state = reactive({
  practiceName: "Praxis Rodriguez",
  employeeData: { /* ... Ihre MFA-Stammdaten ... */ },
  functionAssignments: { "Labor": "HS", "Anmeldung": "CS", "Büro": "MC", "Springer": "MT" },
  allowedRoles: { /* ... */ },
  weeklyAttendance: { /* ... */ },
  customizableSchedules: { /* ... */ },
  userCheckedStates: {},
  taskNotes: {},
  customTasks: {},
  phaseStates: {},
  dailyArchive: {},
  lastResetDate: ""
});

const activeMfa = ref("MC");
const activeBlockIndex = ref(0);
const activeView = ref("phase");
const toasts = ref([]);

export function useAblaufState() {
  
  // Alle reaktiven Hilfsmethoden hier hinein (getMfaCompletionStats, toggleTaskChecked, etc.)
  const toggleTaskChecked = (mfa, bIdx, tIdx, targetState) => {
    // ... Logik aus alter App.vue ...
    saveState();
  };

  const saveState = async () => {
    // ... Speichern in LocalStorage oder Firebase ...
  };

  return {
    state,
    activeMfa,
    activeBlockIndex,
    activeView,
    toasts,
    toggleTaskChecked,
    saveState
    // ... alle weiteren Methoden exportieren ...
  };
}