<template>
  <HeadlessDialog
    :open="dialogOpen"
    class="relative z-10"
  >
    <HeadlessTransitionRoot
      appear
      :show="dialogOpen && !isOptionsOpen"
      unmount
    >
      <!-- BACKDROP -->
      <HeadlessTransitionChild
        as="template"
        enter="duration-300 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-200 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div class="fixed inset-0 transition-colors duration-300 bg-black/25 pointer-events-none" />
      </HeadlessTransitionChild>

      <!-- PANEL -->
      <HeadlessDialogPanel
        v-if="dialogOpen && !isOptionsOpen"
        class="fixed inset-0 overflow-y-auto transition-opacity duration-300"
      >
        <div class="flex items-center justify-center min-h-full p-4 text-center">
          <HeadlessTransitionChild
            enter="duration-300 ease-out"
            enter-from="opacity-0 scale-95"
            enter-to="opacity-100 scale-100"
            leave="duration-200 ease-in"
            leave-from="opacity-100 scale-100"
            leave-to="opacity-0 scale-95"
          >
            <!-- RESPONSIVE CONTAINER -->
            <div
              data-results-panel
              class="p-6 overflow-hidden text-left align-middle transition-all transform text-text dark:text-text bg-surface dark:bg-surface rounded-md shadow-xl w-[clamp(320px,calc(100vw-2rem),800px)]"
            >
              <div ref="slotRef">
                <slot />
              </div>
            </div>
          </HeadlessTransitionChild>
        </div>
      </HeadlessDialogPanel>
    </HeadlessTransitionRoot>
  </HeadlessDialog>
  <!-- Outside the dialog so a peek can close it without taking these controls with it. -->
  <Teleport to="body">
    <div
      v-if="showPeekToggle"
      class="absolute inset-x-0 z-50 mx-auto w-max text-white bottom-[5%] flex flex-col items-center sm:flex-row sm:justify-center gap-2"
    >
      <button
        class="w-48 game-ui-btn place-content-center"
        @click="() => openOptions('yaku')"
      >
        <Icon name="mdi:cards-outline" />
        {{ t('menu.options.tabs.yaku') }}
      </button>
      <button
        data-results-toggle
        :class="['w-48 game-ui-btn place-content-center', modalHidden && 'animate-pulse']"
        @click="toggleModal"
      >
        <Icon
          v-if="modalHidden"
          name="mdi:eye-off-outline"
        />
        <Icon
          v-else
          name="mdi:eye-outline"
        />
        {{ t('common.actions.showTable') }}
      </button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useGameDataStore } from '~~/stores/gameDataStore'

const { t } = useI18n()
const props = defineProps<{ show: boolean }>()

/** True while the player is peeking at the table instead of the results. */
const modalHidden = ref(false)

const { openOptions, isOpen: isOptionsOpen } = useOptionsPanel()
const ds = useGameDataStore()

/**
 * Peeking closes the dialog. Leaving it open marks the app inert, which locks
 * every control that is not inside the dialog, including the board.
 */
const dialogOpen = computed(() => props.show && !modalHidden.value)

/**
 * Show Table stays on screen while the results are hidden, including after the
 * round or the match has ended, so a peek can always be undone.
 */
const showPeekToggle = computed(
  () =>
    props.show && !isOptionsOpen.value && (modalHidden.value || (!ds.gameOver && !ds.roundOver)),
)

const toggleModal = () => {
  modalHidden.value = !modalHidden.value
}

// A peek belongs to one viewing. The next time the panel is shown, start open.
watch(
  () => props.show,
  (visible, wasVisible) => {
    if (!visible || wasVisible === false) modalHidden.value = false
  },
)

// Ending the round or the match always brings the results (and Next) back.
watch(
  () => [ds.roundOver, ds.gameOver] as const,
  ([roundOver, gameOver]) => {
    if (roundOver || gameOver) modalHidden.value = false
  },
)
</script>
