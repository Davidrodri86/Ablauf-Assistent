<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const { state, login } = useAblaufState();

// Keine Vorauswahl mehr, Startwert ist leer
const selectedUser = ref("");
const password = ref("");
const errorMessage = ref("");

const handleLogin = () => {
  // Eingabe bereinigen und in Großbuchstaben umwandeln (z.B. "mc" -> "MC")
  const upperId = selectedUser.value.trim().toUpperCase();
  
  if (login(upperId, password.value)) {
    errorMessage.value = "";
  } else {
    // Generische Fehlermeldung, damit niemand erraten kann, ob nur das Passwort oder das Kürzel falsch war
    errorMessage.value = "Kürzel oder Passwort falsch!";
    password.value = "";
  }
};
</script>

<template>
  <div class="min-h-screen bg-grau-900 flex items-center justify-center p-4">
    <div class="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-grau-200 overflow-hidden">
      
      <!-- Header -->
      <div class="bg-gradient-to-r from-grau-800 to-grau-900 p-8 text-center border-b-4 border-gold-400">
        <div class="bg-white/10 p-3 rounded-2xl inline-block mb-3 border border-gold-300/30">
          <svg class="w-10 h-10 text-gold-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8V7z"></path>
          </svg>
        </div>
        <h2 class="text-2xl font-black text-white tracking-tight">System-Login</h2>
        <p class="text-gold-300 font-medium mt-1">{{ state.practiceName }}</p>
      </div>

      <!-- Form -->
      <div class="p-8">
        <form @submit.prevent="handleLogin" class="space-y-5">
          
          <div>
            <label class="block text-xs font-black text-grau-500 uppercase tracking-wider mb-2">Benutzer-Kürzel</label>
            <!-- autofocus: Setzt den Cursor direkt in dieses Feld -->
            <!-- uppercase: Wandelt die Eingabe optisch direkt in Großbuchstaben um -->
            <input type="text" v-model="selectedUser" autofocus placeholder="z.B. MC oder DRA" class="w-full p-3 bg-grau-50 border border-grau-300 rounded-xl font-bold text-grau-800 outline-none focus:ring-2 focus:ring-gold-400 transition uppercase" required>
          </div>

          <div>
            <label class="block text-xs font-black text-grau-500 uppercase tracking-wider mb-2">Passwort</label>
            <input type="password" v-model="password" placeholder="••••••••" class="w-full p-3 bg-grau-50 border border-grau-300 rounded-xl font-bold text-grau-800 outline-none focus:ring-2 focus:ring-gold-400 transition" required>
          </div>

          <div v-if="errorMessage" class="p-3 bg-red-50 border border-red-200 text-red-600 text-xs font-bold rounded-xl text-center">
            ❌ {{ errorMessage }}
          </div>

          <button type="submit" class="w-full bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-grau-900 font-black text-sm py-3.5 rounded-xl shadow-lg transform transition hover:-translate-y-0.5">
            Anmelden
          </button>
        </form>
      </div>

    </div>
  </div>
</template>