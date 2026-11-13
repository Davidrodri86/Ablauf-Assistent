<!-- ============================================================ -->
<!-- DATEI: src/components/LoginScreen.vue                        -->
<!-- ============================================================ -->

<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const { state, sortedEmployeeList, login, getEmployeeFullName } = useAblaufState();

const userId = ref('');
const password = ref('');
const errorMessage = ref('');
const showPassword = ref(false);
const isSubmitting = ref(false);

// Ermöglicht es, auf einem Tablet direkt auf ein Mitarbeiter-Kürzel zu tippen
const handleQuickSelect = (empKey) => {
  userId.value = empKey;
  errorMessage.value = '';
  // Passwortfeld direkt anspringen
  const pwdInput = document.getElementById('login-password-field');
  if (pwdInput) pwdInput.focus();
};

const handleLogin = () => {
  errorMessage.value = '';
  if (!userId.value.trim()) {
    errorMessage.value = 'Bitte geben Sie Ihr Benutzer-Kürzel ein.';
    return;
  }
  if (!password.value) {
    errorMessage.value = 'Bitte geben Sie Ihr Passwort ein.';
    return;
  }

  isSubmitting.value = true;
  const success = login(userId.value.trim(), password.value);
  isSubmitting.value = false;

  if (!success) {
    errorMessage.value = 'Ungültiges Kürzel oder falsches Passwort!';
    password.value = '';
  }
};
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 flex items-center justify-center p-4 sm:p-6 select-none">
    
    <!-- LOGIN-KARTE IM MODERNEN PRAXIS-STIL -->
    <div class="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden animate-fade-in">
      
      <!-- KOPFZEILE MIT LOGO & PRAXISNAME -->
      <div class="p-8 pb-6 text-center border-b border-slate-100 bg-gradient-to-b from-sky-50/60 to-white">
        <div class="w-16 h-16 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center text-3xl shadow-inner mx-auto mb-3.5">
          🗂️
        </div>
        <h2 class="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight leading-tight">
          Ablauf-Assistent
        </h2>
        <p class="text-xs font-bold text-sky-600 uppercase tracking-widest mt-1">
          {{ state.practiceName || 'Praxis Rodriguez' }}
        </p>
        <p class="text-xs font-medium text-slate-400 mt-2">
          Praxismanagement & QM-Echtzeitsystem
        </p>
      </div>

      <!-- FORMULARBEREICH -->
      <div class="p-8 pt-6 space-y-6">

        <!-- SCHNELLAUSWAHL FÜR TABLETS & PRAXIS-PCS -->
        <div>
          <label class="block text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2 pl-1">
            Mitarbeiter / Admin wählen:
          </label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="empKey in sortedEmployeeList"
              :key="empKey"
              type="button"
              @click="handleQuickSelect(empKey)"
              :class="userId.toUpperCase() === empKey ? 'bg-sky-600 text-white border-sky-700 shadow-sm ring-2 ring-sky-200 font-black' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 font-bold'"
              class="px-3 py-1.5 rounded-xl text-xs border transition flex items-center gap-1.5 cursor-pointer"
              :title="getEmployeeFullName(empKey)"
            >
              <span>{{ state.employeeData[empKey]?.role === 'admin' ? '🛡️' : '👤' }}</span>
              <span>{{ empKey }}</span>
            </button>
          </div>
        </div>

        <!-- FORMULAR -->
        <form @submit.prevent="handleLogin" class="space-y-4">
          
          <!-- KÜRZEL-EINGABE -->
          <div>
            <label class="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
              Benutzer-Kürzel
            </label>
            <div class="relative">
              <span class="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 text-sm">👤</span>
              <input
                v-model="userId"
                type="text"
                placeholder="Z. B. MC oder DRA"
                autocomplete="username"
                class="w-full text-sm font-bold uppercase tracking-wider bg-slate-50 border-2 border-slate-200 focus:border-sky-500 focus:bg-white rounded-xl pl-10 pr-4 py-3 outline-none transition text-slate-800 placeholder:normal-case placeholder:font-medium placeholder:text-slate-400 shadow-inner"
              />
            </div>
          </div>

          <!-- PASSWORT-EINGABE -->
          <div>
            <label class="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5 pl-1">
              Passwort
            </label>
            <div class="relative">
              <span class="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400 text-sm">🔑</span>
              <input
                id="login-password-field"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Passwort eingeben..."
                autocomplete="current-password"
                class="w-full text-sm font-bold bg-slate-50 border-2 border-slate-200 focus:border-sky-500 focus:bg-white rounded-xl pl-10 pr-11 py-3 outline-none transition text-slate-800 placeholder:font-medium placeholder:text-slate-400 shadow-inner"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                class="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 transition cursor-pointer text-sm"
                title="Passwort anzeigen/ausblenden"
              >
                {{ showPassword ? '🙈' : '👁️' }}
              </button>
            </div>
          </div>

          <!-- FEHLERMELDUNG -->
          <div v-if="errorMessage" class="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2 animate-shake">
            <span>⚠️</span>
            <span>{{ errorMessage }}</span>
          </div>

          <!-- ANMELDE-BUTTON -->
          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full bg-sky-600 hover:bg-sky-500 text-white font-black py-3.5 px-6 rounded-xl shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
          >
            <span v-if="isSubmitting" class="animate-spin">⏳</span>
            <span>Anmelden ➔</span>
          </button>
        </form>

        <!-- HINWEIS -->
        <div class="pt-4 border-t border-slate-100 text-center">
          <p class="text-[11px] font-semibold text-slate-400">
            Standard-Passwörter: Admin = <strong class="text-sky-600 font-mono">ADMIN</strong> | MFAs = <strong class="text-sky-600 font-mono">Pass123!</strong>
          </p>
        </div>

      </div>

    </div>
  </div>
</template>

<style scoped>
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-4px); }
  40%, 80% { transform: translateX(4px); }
}
.animate-shake {
  animation: shake 0.4s ease-in-out;
}
</style>