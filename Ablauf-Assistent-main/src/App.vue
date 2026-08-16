// ============================================================
// DATEI: src/App.vue
// ============================================================

<script setup>
import { useAblaufState } from './composables/useAblaufState';

import LoginScreen from './components/LoginScreen.vue';
import HeaderSection from './components/HeaderSection.vue';
import TeamRadar from './components/TeamRadar.vue';
import AdminPanel from './components/AdminPanel.vue';
import TaskChecklist from './components/TaskChecklist.vue';
import ReportModal from './components/ReportModal.vue';

const {
  isLoggedIn,
  isAdminActive,
  activeView,
  toasts,
  removeToast,
  confirmModal,
  noteModal,
  renameRoleModal,
  deleteTaskNote,
  saveTaskNote,
  saveRenameRole
} = useAblaufState();
</script>

<template>
  <LoginScreen v-if="!isLoggedIn" />

  <div v-else class="flex flex-col min-h-screen bg-grau-50 text-grau-800">
    <div class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none print:hidden">
      <transition-group name="toast-fade">
        <div v-for="toast in toasts" :key="toast.id" class="pointer-events-auto bg-grau-900 border-l-4 border-gold-300 text-white p-4 rounded-xl shadow-xl flex justify-between items-center animate-fade-in">
          <span class="text-xs font-semibold">{{ toast.text }}</span>
          <button type="button" @click.prevent="removeToast(toast.id)" class="text-gold-300 hover:text-white ml-3 text-xs font-bold">✕</button>
        </div>
      </transition-group>
    </div>

    <HeaderSection class="print:hidden" />

    <main class="flex-grow max-w-[1600px] w-full mx-auto px-4 py-6 sm:px-6 lg:px-8 print:hidden" :class="isAdminActive ? 'flex flex-col gap-8' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'">
      <template v-if="isAdminActive">
        <div class="flex flex-col gap-6">
          <TaskChecklist />
        </div>
        <!-- NEU: Das AdminPanel wird nur im Tab "Verwaltung & Auswertung" angezeigt -->
        <AdminPanel v-if="activeView === 'admin_settings'" />
      </template>
      <template v-else>
        <div class="lg:col-span-7 flex flex-col gap-6">
          <TaskChecklist />
        </div>
        <div class="lg:col-span-5 flex flex-col gap-6">
          <TeamRadar />
        </div>
      </template>
    </main>

    <div v-if="confirmModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-red-600 mb-3"><span class="text-2xl">⚠️</span><h3 class="text-lg font-bold">{{ confirmModal.title }}</h3></div>
        <p class="text-xs text-grau-500 mb-5 leading-relaxed">{{ confirmModal.text }}</p>
        <div class="flex justify-end gap-2">
          <button type="button" @click.prevent="confirmModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
          <button type="button" @click.prevent="confirmModal.onConfirm" class="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl">Ja, fortfahren</button>
        </div>
      </div>
    </div>

    <div v-if="noteModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-gold-600 mb-3"><span class="text-2xl">💬</span><h3 class="text-lg font-bold">Notiz eintragen</h3></div>
        <p class="text-[11px] text-grau-500 mb-4 bg-grau-50 p-2 rounded border border-grau-200 font-semibold">{{ noteModal.taskName }}</p>
        <textarea v-model="noteModal.value" rows="3" placeholder="Notieren..." class="w-full text-xs p-3 border rounded-xl outline-none focus:ring-2 focus:ring-gold-500 mb-5 resize-none font-medium"></textarea>
        <div class="flex justify-between gap-2">
          <button type="button" @click.prevent="deleteTaskNote" class="px-3 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 border border-transparent rounded-xl">Löschen</button>
          <div class="flex gap-2 justify-end flex-grow">
            <button type="button" @click.prevent="noteModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
            <button type="button" @click.prevent="saveTaskNote" class="px-4 py-2 text-xs font-bold text-white bg-gold-500 hover:bg-gold-600 rounded-xl">Speichern</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="renameRoleModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-amber-800 mb-3"><span class="text-2xl">✏️</span><h3 class="text-lg font-bold">Rolle umbenennen</h3></div>
        <input type="text" v-model="renameRoleModal.value" class="w-full text-xs px-3 py-2.5 bg-grau-50 border rounded-xl outline-none focus:ring-2 focus:ring-amber-500 mb-5 font-bold">
        <div class="flex justify-end gap-2">
          <button type="button" @click.prevent="renameRoleModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
          <button type="button" @click.prevent="saveRenameRole" class="px-4 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-xl">Speichern</button>
        </div>
      </div>
    </div>

    <ReportModal />

  </div>
</template>