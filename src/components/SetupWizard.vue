<!-- ============================================================ -->
<!-- DATEI: src/components/SetupWizard.vue                        -->
<!-- ============================================================ -->

<script setup>
import { reactive, ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const { finalizeSetup } = useAblaufState();

const currentStep = ref(1);

const setupData = reactive({
  practiceName: "",
  rooms: {
    "Anmeldung": { color: "bg-sky-50 text-sky-800 border-sky-200", badge: "bg-sky-600 text-white", emoji: "💻" }
  },
  employees: {
    "DRA": { firstName: "Dr.", lastName: "Admin", role: "admin", password: "ADMIN" }
  },
  roles: ["MFA Anmeldung"]
});

const tempRoomName = ref("");
const tempRoomEmoji = ref("🩺");
const tempEmpId = ref("");
const tempEmpFirst = ref("");
const tempEmpLast = ref("");
const tempRoleName = ref("");

const addRoom = () => {
  if (tempRoomName.value && tempRoomEmoji.value && !setupData.rooms[tempRoomName.value]) {
    setupData.rooms[tempRoomName.value] = { color: "bg-slate-100 text-slate-800 border-slate-300", badge: "bg-slate-600 text-white", emoji: tempRoomEmoji.value };
    tempRoomName.value = "";
    tempRoomEmoji.value = "🩺";
  }
};
const removeRoom = (key) => delete setupData.rooms[key];

const addEmp = () => {
  if (tempEmpId.value && tempEmpFirst.value && !setupData.employees[tempEmpId.value.toUpperCase()]) {
    setupData.employees[tempEmpId.value.toUpperCase()] = {
      firstName: tempEmpFirst.value,
      lastName: tempEmpLast.value,
      role: "mfa",
      password: "Pass123!"
    };
    tempEmpId.value = "";
    tempEmpFirst.value = "";
    tempEmpLast.value = "";
  }
};
const removeEmp = (key) => {
  if (key !== "DRA") delete setupData.employees[key];
};

const addRole = () => {
  if (tempRoleName.value && !setupData.roles.includes(tempRoleName.value)) {
    setupData.roles.push(tempRoleName.value);
    tempRoleName.value = "";
  }
};
const removeRole = (role) => {
  setupData.roles = setupData.roles.filter(r => r !== role);
};

const nextStep = () => {
  if (currentStep.value === 1 && !setupData.practiceName) return alert("Bitte Praxisnamen eingeben!");
  if (currentStep.value === 2 && Object.keys(setupData.rooms).length === 0) return alert("Bitte mindestens einen Raum anlegen!");
  if (currentStep.value === 3 && Object.keys(setupData.employees).length <= 1) return alert("Bitte mindestens eine MFA anlegen!");
  if (currentStep.value === 4 && setupData.roles.length === 0) return alert("Bitte mindestens eine Dienstrolle anlegen!");
  
  if (currentStep.value < 5) currentStep.value++;
};

const prevStep = () => {
  if (currentStep.value > 1) currentStep.value--;
};

const completeSetup = () => {
  finalizeSetup(setupData);
};
</script>

<template>
  <div class="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center p-4 sm:p-8 animate-fade-in select-none">
    <div class="max-w-3xl w-full bg-white text-slate-800 rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
      
      <div class="bg-slate-50 border-b border-slate-200 px-8 py-6 flex justify-between items-center">
        <div>
          <h2 class="text-xl font-black text-slate-800 tracking-tight">Ersteinrichtung</h2>
          <p class="text-xs font-bold text-slate-500 uppercase tracking-widest mt-1">Schritt {{ currentStep }} von 5</p>
        </div>
        <div class="flex gap-2">
          <div v-for="i in 5" :key="i" class="w-3 h-3 rounded-full transition-all duration-300" :class="i <= currentStep ? 'bg-sky-500' : 'bg-slate-200'"></div>
        </div>
      </div>

      <div class="p-8 min-h-[400px]">
        <div v-if="currentStep === 1" class="space-y-6">
          <div class="w-16 h-16 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-sky-100 mb-6">🏥</div>
          <h3 class="text-3xl font-black tracking-tight">Willkommen beim Ablauf-Assistenten!</h3>
          <p class="text-slate-500 font-medium">Wie lautet der Name Ihrer Praxis?</p>
          <input v-model="setupData.practiceName" type="text" placeholder="Z. B. Gemeinschaftspraxis Rodriguez" class="w-full text-lg bg-slate-50 border-2 border-slate-200 rounded-xl px-5 py-4 outline-none focus:border-sky-500 font-bold transition shadow-inner">
        </div>

        <div v-if="currentStep === 2" class="space-y-6">
          <div class="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-emerald-100 mb-6">📍</div>
          <h3 class="text-3xl font-black tracking-tight">Welche Räume gibt es?</h3>
          <p class="text-slate-500 font-medium">Legen Sie die Arbeitsbereiche fest (z. B. Labor, Anmeldung, Büro).</p>
          
          <div class="flex flex-wrap gap-2">
            <div v-for="(cfg, rName) in setupData.rooms" :key="rName" class="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-sm font-bold text-emerald-800 shadow-sm">
              <span>{{ cfg.emoji }}</span> {{ rName }}
              <button @click="removeRoom(rName)" class="ml-2 text-emerald-400 hover:text-emerald-700 cursor-pointer">✕</button>
            </div>
          </div>
          
          <div class="flex gap-2">
            <input v-model="tempRoomEmoji" type="text" placeholder="🧪" class="w-16 text-center text-lg bg-slate-50 border-2 border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-bold">
            <input v-model="tempRoomName" @keyup.enter="addRoom" type="text" placeholder="Raumname (z. B. Labor)" class="flex-grow text-sm bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-emerald-500 font-bold">
            <button @click="addRoom" class="bg-emerald-600 text-white px-6 py-3 rounded-xl font-black shadow-md hover:bg-emerald-700 transition cursor-pointer">+ Hinzufügen</button>
          </div>
        </div>

        <div v-if="currentStep === 3" class="space-y-6">
          <div class="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-amber-100 mb-6">👩‍⚕️</div>
          <h3 class="text-3xl font-black tracking-tight">Wer arbeitet im Team?</h3>
          <p class="text-slate-500 font-medium">Legen Sie Mitarbeiterinnen an. Jede Person benötigt ein eindeutiges Kürzel.</p>
          
          <div class="flex flex-col gap-2 max-h-48 overflow-y-auto pr-2">
            <div v-for="(emp, id) in setupData.employees" :key="id" class="flex items-center justify-between bg-amber-50 border border-amber-200 px-4 py-3 rounded-xl text-sm shadow-sm">
              <div class="flex items-center gap-3">
                <span class="bg-amber-500 text-white font-black px-2 py-1 rounded-md text-xs shadow-inner">{{ id }}</span>
                <span class="font-bold text-amber-900">{{ emp.firstName }} {{ emp.lastName }}</span>
                <span v-if="emp.role === 'admin'" class="text-[10px] uppercase font-black tracking-widest text-slate-400 bg-white px-2 py-0.5 rounded border">Admin (Pflicht)</span>
              </div>
              <button v-if="emp.role !== 'admin'" @click="removeEmp(id)" class="text-amber-400 hover:text-rose-500 font-black cursor-pointer">✕</button>
            </div>
          </div>
          
          <div class="flex gap-2">
            <input v-model="tempEmpId" type="text" placeholder="Kürzel (z.B. AB)" class="w-28 text-sm uppercase bg-slate-50 border-2 border-slate-200 rounded-xl px-3 outline-none focus:border-amber-500 font-bold">
            <input v-model="tempEmpFirst" type="text" placeholder="Vorname" class="flex-grow text-sm bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-amber-500 font-bold">
            <input v-model="tempEmpLast" @keyup.enter="addEmp" type="text" placeholder="Nachname" class="flex-grow text-sm bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-amber-500 font-bold">
            <button @click="addEmp" class="bg-amber-500 text-white px-6 py-3 rounded-xl font-black shadow-md hover:bg-amber-600 transition cursor-pointer">+</button>
          </div>
        </div>

        <div v-if="currentStep === 4" class="space-y-6">
          <div class="w-16 h-16 bg-fuchsia-50 text-fuchsia-600 rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-fuchsia-100 mb-6">📋</div>
          <h3 class="text-3xl font-black tracking-tight">Welche Dienstrollen gibt es?</h3>
          <p class="text-slate-500 font-medium">Dies sind die Arbeitsstationen für den Dienstplan (z. B. "MFA Labor", "MFA Anmeldung").</p>
          
          <div class="flex flex-wrap gap-2">
            <div v-for="rName in setupData.roles" :key="rName" class="flex items-center gap-2 bg-fuchsia-50 border border-fuchsia-200 px-4 py-2 rounded-xl text-sm font-bold text-fuchsia-800 shadow-sm">
              {{ rName }}
              <button @click="removeRole(rName)" class="ml-2 text-fuchsia-400 hover:text-rose-500 cursor-pointer">✕</button>
            </div>
          </div>
          
          <div class="flex gap-2">
            <input v-model="tempRoleName" @keyup.enter="addRole" type="text" placeholder="Rollenname (z. B. MFA Labor)" class="flex-grow text-sm bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-fuchsia-500 font-bold">
            <button @click="addRole" class="bg-fuchsia-600 text-white px-6 py-3 rounded-xl font-black shadow-md hover:bg-fuchsia-700 transition cursor-pointer">+ Hinzufügen</button>
          </div>
        </div>

        <div v-if="currentStep === 5" class="space-y-6 text-center pt-8">
          <div class="text-7xl mb-6">🚀</div>
          <h3 class="text-3xl font-black tracking-tight text-slate-800">Alles bereit!</h3>
          <p class="text-slate-500 font-medium max-w-md mx-auto">
            Die Praxisdatenbank wurde vorkonfiguriert.
          </p>
          <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 max-w-sm mx-auto shadow-inner">
            Admin-Login: Kürzel <strong class="text-sky-600">DRA</strong> | Passwort <strong class="text-sky-600">ADMIN</strong>
          </div>
        </div>
      </div>

      <div class="bg-slate-50 border-t border-slate-200 px-8 py-5 flex justify-between items-center">
        <button v-if="currentStep > 1 && currentStep < 5" @click="prevStep" class="text-sm font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer">
          ← Zurück
        </button>
        <div v-else></div>

        <button v-if="currentStep < 5" @click="nextStep" class="bg-slate-800 hover:bg-slate-900 text-white px-8 py-3 rounded-xl text-sm font-black shadow-lg transition cursor-pointer">
          Weiter →
        </button>
        <button v-if="currentStep === 5" @click="completeSetup" class="bg-sky-600 hover:bg-sky-700 text-white px-8 py-3 rounded-xl text-sm font-black shadow-lg transition cursor-pointer">
          System starten!
        </button>
      </div>

    </div>
  </div>
</template>