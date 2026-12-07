
<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    temperature?: number | string | null
    bleeding?: boolean
  }>(),
  {
    temperature: null,
    bleeding: false,
  }
)

const currentTemperature = computed(() => {
  const value = Number(props.temperature)

  return Number.isFinite(value) ? value : null
})

// 化療期間體溫達 38°C 或以上即觸發警報
const hasFever = computed(() => {
  return currentTemperature.value !== null &&
    currentTemperature.value >= 38
})

// 出血、血便、血尿或已納入的出血傾向
const hasBleeding = computed(() => props.bleeding)

const isCritical = computed(() => {
  return hasFever.value || hasBleeding.value
})

const modalVisible = ref(false)

// 首次觸發時立即顯示全螢幕警報
// 警訊解除後重置，下一次觸發會再次跳出
watch(
  isCritical,
  (active) => {
    modalVisible.value = active
  },
  { immediate: true }
)

function acknowledgeAlert() {
  modalVisible.value = false
}

function reopenAlert() {
  modalVisible.value = true
}
</script>

<template>
  <div v-if="isCritical" class="critical-alert-root">

    <!-- 全螢幕緊急警報 -->
    <div
      v-if="modalVisible"
      class="critical-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="critical-title"
      aria-describedby="critical-description"
    >
      <section class="critical-dialog">

        <div class="critical-top-line">
          CRITICAL ALERT · 緊急安全警報
        </div>

        <div class="critical-content">

          <div class="critical-icon">
            !
          </div>

          <p class="critical-eyebrow">
            CHEMO CARE · PATIENT SAFETY SYSTEM
          </p>

          <h2 id="critical-title">
            紅線緊急警報
          </h2>

          <p class="critical-intro">
            系統偵測到可能影響您健康安全的警訊。
            請立即停止一般填寫流程，優先處理目前狀況。
          </p>

          <div class="critical-reasons">

            <div v-if="hasFever" class="critical-reason">
              <strong>⚠ 體溫異常</strong>

              <p>
                您輸入的體溫為
                {{ currentTemperature }}°C，
                已達 38°C 或以上的發燒警示門檻。
              </p>
            </div>

            <div v-if="hasBleeding" class="critical-reason">
              <strong>⚠ 出血傾向</strong>

              <p>
                您回報了出血相關警訊，
                可能涉及一般出血、血便、血尿或出血傾向。
              </p>
            </div>

          </div>

          <div class="critical-action">

            <h3>
              請立即採取以下行動
            </h3>

            <ol>
              <li>
                立即聯絡治療團隊，使用院方提供的緊急聯絡電話。
              </li>

              <li>
                依照治療團隊指示立即就醫或前往急診。
              </li>

              <li>
                若有大量出血、昏厥、意識改變或其他危急情況，
                請立即撥打 119。
              </li>
            </ol>

          </div>

          <p id="critical-description" class="critical-disclaimer">
            請勿等待 App 通知或護理師訊息回覆。
            本系統不會自動撥打電話或保證醫療人員即時收到警報。
          </p>

          <button
            type="button"
            class="critical-confirm-button"
            @click="acknowledgeAlert"
          >
            我已了解，現在聯絡醫療團隊
          </button>

        </div>

      </section>
    </div>

    <!-- 收起彈窗後仍保留的持續警報 -->
    <div
      v-else
      class="critical-persistent"
      role="alert"
      aria-live="assertive"
    >
      <div>
        <strong>⛔ 紅線緊急警報仍有效</strong>

        <p>
          請立即聯絡治療團隊，並依指示就醫。
          不要等待 App 或訊息回覆。
        </p>
      </div>

      <button type="button" @click="reopenAlert">
        重新查看警報
      </button>
    </div>

  </div>
</template>

<style scoped>
.critical-overlay {
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  overflow-y: auto;
  background: rgba(35, 5, 9, 0.92);
  backdrop-filter: blur(7px);
}

.critical-dialog {
  width: 100%;
  max-width: 580px;
  overflow: hidden;
  border: 3px solid #dc2626;
  border-radius: 18px;
  background: #fffafa;
  box-shadow: 0 0 0 5px rgba(239, 68, 68, 0.18),
    0 20px 80px rgba(0, 0, 0, 0.45);
  animation: critical-entry 0.25s ease-out;
}

.critical-top-line {
  padding: 15px 20px;
  background: #991b1b;
  color: white;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 1.5px;
  text-align: center;
}

.critical-content {
  padding: 30px;
  color: #493d35;
  text-align: center;
}

.critical-icon {
  display: grid;
  width: 72px;
  height: 72px;
  margin: 0 auto 18px;
  place-items: center;
  border: 5px solid #b91c1c;
  border-radius: 50%;
  background: #fee2e2;
  color: #991b1b;
  font-size: 44px;
  font-weight: 900;
  animation: critical-pulse 1.5s infinite;
}

.critical-eyebrow {
  color: #b91c1c;
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 1.7px;
}

.critical-content h2 {
  margin: 10px 0;
  color: #991b1b;
  font-size: 30px;
  font-weight: 900;
}

.critical-intro {
  margin: 12px 0 22px;
  font-size: 16px;
  line-height: 1.8;
}

.critical-reasons {
  display: grid;
  gap: 12px;
  text-align: left;
}

.critical-reason {
  padding: 17px;
  border: 1px solid #f3b4b4;
  border-left: 6px solid #dc2626;
  border-radius: 10px;
  background: #fff0f0;
}

.critical-reason strong {
  color: #991b1b;
  font-size: 17px;
}

.critical-reason p {
  margin: 8px 0 0;
  color: #6f2020;
  font-size: 15px;
  line-height: 1.8;
}

.critical-action {
  margin-top: 20px;
  padding: 19px;
  border-radius: 10px;
  background: #3f1015;
  color: white;
  text-align: left;
}

.critical-action h3 {
  margin: 0 0 12px;
  color: #fff;
  font-size: 18px;
}

.critical-action ol {
  margin: 0;
  padding-left: 22px;
}

.critical-action li {
  margin: 9px 0;
  font-size: 14px;
  line-height: 1.8;
}

.critical-disclaimer {
  margin: 18px 0;
  color: #991b1b;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.8;
}

.critical-confirm-button {
  width: 100%;
  padding: 16px;
  border: 0;
  border-radius: 10px;
  background: #b91c1c;
  color: white;
  font-size: 17px;
  font-weight: 800;
  cursor: pointer;
}

.critical-confirm-button:hover {
  background: #991b1b;
}

.critical-confirm-button:focus-visible,
.critical-persistent button:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 3px;
}

.critical-persistent {
  position: fixed;
  z-index: 99998;
  right: 16px;
  bottom: 16px;
  left: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border: 2px solid #fecaca;
  border-radius: 12px;
  background: #991b1b;
  color: white;
  box-shadow: 0 8px 30px rgba(80, 0, 0, 0.3);
}

.critical-persistent strong {
  font-size: 16px;
}

.critical-persistent p {
  margin: 5px 0 0;
  font-size: 13px;
  line-height: 1.6;
}

.critical-persistent button {
  flex-shrink: 0;
  padding: 10px 14px;
  border: 1px solid white;
  border-radius: 8px;
  background: white;
  color: #991b1b;
  font-weight: 800;
  cursor: pointer;
}

@keyframes critical-pulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.3);
  }
  50% {
    box-shadow: 0 0 0 12px rgba(220, 38, 38, 0);
  }
}

@keyframes critical-entry {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 600px) {
  .critical-content {
    padding: 22px 18px;
  }

  .critical-content h2 {
    font-size: 25px;
  }

  .critical-persistent {
    flex-direction: column;
    align-items: stretch;
  }

  .critical-persistent button {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .critical-icon,
  .critical-dialog {
    animation: none;
  }
}
</style>
